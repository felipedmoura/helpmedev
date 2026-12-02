// Package httpapi exposes netkit over HTTP/JSON (contract: api/openapi.yaml).
package httpapi

import (
	"context"
	"log/slog"
	"net/http"
	"time"

	"go.opentelemetry.io/contrib/instrumentation/net/http/otelhttp"
	"go.opentelemetry.io/otel/trace"

	"helpmedev/netkit/internal/brasilapi"
	"helpmedev/netkit/internal/dns"
	"helpmedev/netkit/internal/fetch"
	"helpmedev/netkit/internal/rdap"
	"helpmedev/netkit/internal/sitefiles"
	"helpmedev/netkit/internal/telemetry"
	"helpmedev/netkit/internal/tlscheck"
	"helpmedev/netkit/internal/webinspect"
)

// MaxBodyBytes bounds request bodies; a lookup request is a few hundred bytes.
const MaxBodyBytes = 4 << 10

// DNSLookuper is implemented by *dns.Service.
type DNSLookuper interface {
	Lookup(ctx context.Context, hostname string, types []dns.RecordType) (dns.Result, error)
	Reverse(ctx context.Context, ip string) (dns.ReverseResult, error)
}

// WebInspector is implemented by *webinspect.Service.
type WebInspector interface {
	Inspect(ctx context.Context, rawURL string) (webinspect.Result, error)
}

// DomainLooker is implemented by *rdap.Service.
type DomainLooker interface {
	Lookup(ctx context.Context, domain string) (rdap.Result, error)
}

// BrazilLooker is implemented by *brasilapi.Service.
type BrazilLooker interface {
	CEP(ctx context.Context, cep string) (brasilapi.CEPResult, error)
	CNPJ(ctx context.Context, cnpj string) (brasilapi.CNPJResult, error)
}

// ContentFetcher is implemented by *fetch.Service.
type ContentFetcher interface {
	Fetch(ctx context.Context, req fetch.Request) (fetch.Result, error)
}

// TLSChecker is implemented by *tlscheck.Service.
type TLSChecker interface {
	Check(ctx context.Context, host string, port int) (tlscheck.Result, error)
}

// SiteReader is implemented by *sitefiles.Service.
type SiteReader interface {
	Read(ctx context.Context, rawURL string) (sitefiles.Result, error)
}

// Option enables an optional route.
type Option func(*handlers)

// WithFetcher registers POST /v1/fetch (allow-listed source fetching for the API's content connectors, ADR 0032).
func WithFetcher(fetcher ContentFetcher) Option {
	return func(h *handlers) { h.fetch = fetcher }
}

// WithTLSChecker registers POST /v1/tls/check (certificate chain, trust and protocol support of a public host).
func WithTLSChecker(checker TLSChecker) Option {
	return func(h *handlers) { h.tls = checker }
}

// WithSiteReader registers POST /v1/web/files (robots.txt, sitemap.xml, security.txt, llms.txt and the home page).
func WithSiteReader(reader SiteReader) Option {
	return func(h *handlers) { h.site = reader }
}

// NewHandler wires routes and middleware. inspector, registry and brazil may be nil, which leaves their routes unregistered.
func NewHandler(logger *slog.Logger, lookuper DNSLookuper, inspector WebInspector, registry DomainLooker, brazil BrazilLooker, token string, opts ...Option) http.Handler {
	h := &handlers{logger: logger, dns: lookuper, web: inspector, rdap: registry, br: brazil}

	for _, opt := range opts {
		opt(h)
	}

	mux := http.NewServeMux()
	// Liveness probes are not traced: they would drown real traffic.
	mux.HandleFunc("GET /healthz", h.health)
	mux.Handle("POST /v1/dns/reverse", traced("POST /v1/dns/reverse", requireToken(token, http.HandlerFunc(h.reverseDNS))))
	mux.Handle("POST /v1/dns/lookup", traced("POST /v1/dns/lookup", requireToken(token, http.HandlerFunc(h.lookupDNS))))

	if inspector != nil {
		mux.Handle("POST /v1/web/inspect", traced("POST /v1/web/inspect", requireToken(token, http.HandlerFunc(h.inspectWeb))))
	}

	if registry != nil {
		mux.Handle("POST /v1/rdap/domain", traced("POST /v1/rdap/domain", requireToken(token, http.HandlerFunc(h.lookupRDAP))))
	}

	if h.tls != nil {
		mux.Handle("POST /v1/tls/check", traced("POST /v1/tls/check", requireToken(token, http.HandlerFunc(h.checkTLS))))
	}

	if h.site != nil {
		mux.Handle("POST /v1/web/files", traced("POST /v1/web/files", requireToken(token, http.HandlerFunc(h.readSiteFiles))))
	}

	if h.fetch != nil {
		mux.Handle("POST /v1/fetch", traced("POST /v1/fetch", requireToken(token, http.HandlerFunc(h.fetchSource))))
	}

	if brazil != nil {
		mux.Handle("POST /v1/br/cep", traced("POST /v1/br/cep", requireToken(token, http.HandlerFunc(h.lookupCEP))))
		mux.Handle("POST /v1/br/cnpj", traced("POST /v1/br/cnpj", requireToken(token, http.HandlerFunc(h.lookupCNPJ))))
	}

	return requestID(accessLog(logger, recoverPanics(logger, mux)))
}

// NewServer applies conservative timeouts so slow clients cannot hold connections.
func NewServer(addr string, handler http.Handler) *http.Server {
	return &http.Server{
		Addr:              addr,
		Handler:           handler,
		ReadHeaderTimeout: 2 * time.Second,
		ReadTimeout:       5 * time.Second,
		WriteTimeout:      15 * time.Second,
		IdleTimeout:       60 * time.Second,
		MaxHeaderBytes:    8 << 10,
	}
}

// traced wraps a route in a server span that continues the caller's W3C trace and
// carries the API request id. Only method, route and status are recorded.
func traced(route string, next http.Handler) http.Handler {
	annotate := http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		trace.SpanFromContext(r.Context()).SetAttributes(telemetry.AttributeRequestID.String(RequestIDFrom(r.Context())))
		next.ServeHTTP(w, r)
	})

	return otelhttp.NewHandler(annotate, route, otelhttp.WithSpanNameFormatter(func(string, *http.Request) string { return route }))
}
