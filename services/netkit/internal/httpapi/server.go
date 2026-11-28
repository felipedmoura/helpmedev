// Package httpapi exposes netkit over HTTP/JSON (contract: api/openapi.yaml).
package httpapi

import (
	"context"
	"log/slog"
	"net/http"
	"time"

	"helpmedev/netkit/internal/dns"
)

// MaxBodyBytes bounds request bodies; a lookup request is a few hundred bytes.
const MaxBodyBytes = 4 << 10

// DNSLookuper is implemented by *dns.Service.
type DNSLookuper interface {
	Lookup(ctx context.Context, hostname string, types []dns.RecordType) (dns.Result, error)
}

// NewHandler wires routes and middleware.
func NewHandler(logger *slog.Logger, lookuper DNSLookuper, token string) http.Handler {
	h := &handlers{logger: logger, dns: lookuper}

	mux := http.NewServeMux()
	mux.HandleFunc("GET /healthz", h.health)
	mux.Handle("POST /v1/dns/lookup", requireToken(token, http.HandlerFunc(h.lookupDNS)))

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
