// Package fetch performs allow-listed GET requests for the API's content connectors (ADR 0032).
//
// Unlike webinspect, the target is not chosen by a visitor: the API names the exact hosts it expects. Even so, the
// service refuses everything but https on port 443 to a listed host, connects only to public addresses, revalidates
// every redirect, and bounds time, size and content type, so a misconfigured or compromised source cannot be used to
// reach the private network or to exhaust memory.
package fetch

import (
	"context"
	"crypto/tls"
	"crypto/x509"
	"errors"
	"io"
	"mime"
	"net"
	"net/http"
	"net/netip"
	"net/url"
	"strconv"
	"strings"
	"time"

	"helpmedev/netkit/internal/webinspect"
)

const (
	maxRedirects    = 3
	maxURLLength    = 2048
	maxAllowedHosts = 8
	maxHeaderValue  = 512
	userAgent       = "HelpMeDev-Content/1.0 (+https://github.com/felipedmoura/helpmedev)"
	// DefaultMaxBytes bounds the decoded response body.
	DefaultMaxBytes = 5 << 20
)

var (
	// ErrInvalidRequest is returned for a malformed request or a URL that is not https on 443.
	ErrInvalidRequest = errors.New("request must name an https URL and the hosts it may use")
	// ErrHostNotAllowed is returned when the URL, or a redirect, leaves the allow-list.
	ErrHostNotAllowed = errors.New("host is not in the allow-list")
	// ErrTooLarge is returned when the decoded body exceeds the cap.
	ErrTooLarge = errors.New("response body is too large")
	// ErrUnsupportedContent is returned for a content type that is not JSON or XML.
	ErrUnsupportedContent = errors.New("response content type is not supported")
	// ErrUpstream is returned when the source cannot be reached. Code says why.
	ErrUpstream = errors.New("source is unavailable")
)

// UpstreamError carries a stable code (blocked_address, dns_failed, connect_failed, tls_failed, timeout,
// request_failed). It matches ErrUpstream with errors.Is.
type UpstreamError struct{ Code string }

func (e *UpstreamError) Error() string { return e.Code }

func (e *UpstreamError) Is(target error) bool { return target == ErrUpstream }

// Config tunes the service.
type Config struct {
	Resolver webinspect.Resolver
	Timeout  time.Duration
	MaxBytes int64
	// Allow overrides the public-address check. Tests only; nil means webinspect.IsPublic.
	Allow func(netip.Addr) bool
	// TLSRoots overrides the system roots. Tests only.
	TLSRoots *x509.CertPool
	// AnyPort lifts the port 443 rule. Tests only.
	AnyPort bool
}

// Service performs fetches.
type Service struct{ cfg Config }

func NewService(cfg Config) *Service {
	if cfg.Resolver == nil {
		cfg.Resolver = net.DefaultResolver
	}
	if cfg.Timeout <= 0 {
		cfg.Timeout = 12 * time.Second // below the server WriteTimeout, so a slow source cannot cut the reply
	}
	if cfg.MaxBytes <= 0 {
		cfg.MaxBytes = DefaultMaxBytes
	}
	if cfg.Allow == nil {
		cfg.Allow = webinspect.IsPublic
	}

	return &Service{cfg: cfg}
}

// Request is one GET to a listed host.
type Request struct {
	URL          string
	AllowedHosts []string
	Accept       string
	Headers      Headers
}

// Headers are the only request headers a caller may set.
type Headers struct {
	Authorization   string
	IfNoneMatch     string
	IfModifiedSince string
}

// Result is the JSON contract of a fetch. Non-2xx statuses are results, not errors: the caller decides what 404,
// 429 or 5xx mean for its source. Body is only filled for 2xx.
type Result struct {
	Status        int    `json:"status"`
	FinalURL      string `json:"final_url"`
	ContentType   string `json:"content_type,omitempty"`
	ETag          string `json:"etag,omitempty"`
	LastModified  string `json:"last_modified,omitempty"`
	RetryAfter    *int   `json:"retry_after,omitempty"`
	RateRemaining *int   `json:"rate_limit_remaining,omitempty"`
	Body          string `json:"body"`
	DurationMs    int64  `json:"duration_ms"`
}

// Fetch follows redirects manually so each hop is checked against the allow-list.
func (s *Service) Fetch(ctx context.Context, req Request) (Result, error) {
	allowed, err := normalizeHosts(req.AllowedHosts)
	if err != nil {
		return Result{}, err
	}

	current, err := s.parse(req.URL, allowed)
	if err != nil {
		return Result{}, err
	}

	ctx, cancel := context.WithTimeout(ctx, s.cfg.Timeout)
	defer cancel()

	started := time.Now()
	origin := current.Hostname()

	for hop := 0; hop <= maxRedirects; hop++ {
		// Credentials go only to the host the caller named, never to a redirect target.
		headers := req.Headers
		if current.Hostname() != origin {
			headers.Authorization = ""
		}

		result, next, err := s.once(ctx, current, req.Accept, headers)
		if err != nil {
			return Result{}, err
		}

		if next == nil {
			result.DurationMs = time.Since(started).Milliseconds()

			return result, nil
		}

		if hop == maxRedirects {
			return Result{}, &UpstreamError{Code: "too_many_redirects"}
		}

		current, err = s.parse(next.String(), allowed)
		if err != nil {
			return Result{}, ErrHostNotAllowed
		}
	}

	return Result{}, &UpstreamError{Code: "too_many_redirects"}
}

func (s *Service) once(ctx context.Context, target *url.URL, accept string, headers Headers) (Result, *url.URL, error) {
	transport := &http.Transport{
		DialContext: func(ctx context.Context, network, address string) (net.Conn, error) {
			return webinspect.DialPublic(ctx, s.cfg.Resolver, s.cfg.Allow, network, address)
		},
		DisableKeepAlives:      true,
		TLSHandshakeTimeout:    6 * time.Second,
		ResponseHeaderTimeout:  10 * time.Second,
		MaxResponseHeaderBytes: 32 << 10,
		TLSClientConfig:        &tls.Config{RootCAs: s.cfg.TLSRoots, ServerName: target.Hostname(), MinVersion: tls.VersionTLS12},
	}
	defer transport.CloseIdleConnections()

	client := &http.Client{
		Transport:     transport,
		CheckRedirect: func(*http.Request, []*http.Request) error { return http.ErrUseLastResponse },
	}

	request, err := http.NewRequestWithContext(ctx, http.MethodGet, target.String(), nil)
	if err != nil {
		return Result{}, nil, ErrInvalidRequest
	}

	request.Header.Set("User-Agent", userAgent)
	request.Header.Set("Accept", valueOr(accept, "application/json, application/xml;q=0.9, text/xml;q=0.9"))
	setIfPresent(request.Header, "Authorization", headers.Authorization)
	setIfPresent(request.Header, "If-None-Match", headers.IfNoneMatch)
	setIfPresent(request.Header, "If-Modified-Since", headers.IfModifiedSince)

	response, err := client.Do(request)
	if err != nil {
		return Result{}, nil, &UpstreamError{Code: classify(ctx, err)}
	}
	defer func() { _ = response.Body.Close() }()

	if response.StatusCode >= 300 && response.StatusCode < 400 && response.StatusCode != http.StatusNotModified {
		if location, err := response.Location(); err == nil {
			return Result{}, location, nil
		}
	}

	result := Result{
		Status:        response.StatusCode,
		FinalURL:      target.String(),
		ContentType:   mediaType(response.Header.Get("Content-Type")),
		ETag:          response.Header.Get("ETag"),
		LastModified:  response.Header.Get("Last-Modified"),
		RetryAfter:    retryAfter(response.Header.Get("Retry-After")),
		RateRemaining: firstInt(response.Header, "X-RateLimit-Remaining", "RateLimit-Remaining"),
	}

	if response.StatusCode < 200 || response.StatusCode >= 300 {
		return result, nil, nil
	}

	if !supportedContent(result.ContentType) {
		return Result{}, nil, ErrUnsupportedContent
	}

	// The cap applies to the decoded stream, so a small gzip bomb cannot expand past it.
	body, err := io.ReadAll(io.LimitReader(response.Body, s.cfg.MaxBytes+1))
	if err != nil {
		return Result{}, nil, &UpstreamError{Code: classify(ctx, err)}
	}

	if int64(len(body)) > s.cfg.MaxBytes {
		return Result{}, nil, ErrTooLarge
	}

	result.Body = string(body)

	return result, nil, nil
}

func (s *Service) parse(raw string, allowed map[string]bool) (*url.URL, error) {
	raw = strings.TrimSpace(raw)
	if raw == "" || len(raw) > maxURLLength {
		return nil, ErrInvalidRequest
	}

	u, err := url.Parse(raw)
	if err != nil || u.Scheme != "https" || u.User != nil || u.Host == "" || (!s.cfg.AnyPort && u.Port() != "" && u.Port() != "443") {
		return nil, ErrInvalidRequest
	}

	host := strings.ToLower(u.Hostname())
	if _, err := netip.ParseAddr(host); err == nil {
		return nil, ErrInvalidRequest
	}

	if !allowed[host] {
		return nil, ErrHostNotAllowed
	}

	u.Fragment = ""

	return u, nil
}

func normalizeHosts(hosts []string) (map[string]bool, error) {
	if len(hosts) == 0 || len(hosts) > maxAllowedHosts {
		return nil, ErrInvalidRequest
	}

	out := make(map[string]bool, len(hosts))

	for _, host := range hosts {
		host = strings.ToLower(strings.TrimSpace(host))
		if host == "" || len(host) > 253 || strings.ContainsAny(host, "/:@ ?#") || !strings.Contains(host, ".") {
			return nil, ErrInvalidRequest
		}

		out[host] = true
	}

	return out, nil
}

func supportedContent(contentType string) bool {
	switch contentType {
	case "application/json", "application/xml", "text/xml", "application/rss+xml", "application/atom+xml":
		return true
	}

	return strings.HasSuffix(contentType, "+json") || strings.HasSuffix(contentType, "+xml")
}

func mediaType(header string) string {
	parsed, _, err := mime.ParseMediaType(header)
	if err != nil {
		return strings.ToLower(strings.TrimSpace(strings.SplitN(header, ";", 2)[0]))
	}

	return parsed
}

func retryAfter(value string) *int {
	value = strings.TrimSpace(value)
	if value == "" {
		return nil
	}

	if seconds, err := strconv.Atoi(value); err == nil && seconds >= 0 {
		return &seconds
	}

	if at, err := http.ParseTime(value); err == nil {
		seconds := int(time.Until(at).Seconds())
		if seconds < 0 {
			seconds = 0
		}

		return &seconds
	}

	return nil
}

func firstInt(header http.Header, names ...string) *int {
	for _, name := range names {
		if value, err := strconv.Atoi(strings.TrimSpace(header.Get(name))); err == nil {
			return &value
		}
	}

	return nil
}

func setIfPresent(header http.Header, name, value string) {
	if value != "" && len(value) <= maxHeaderValue && !strings.ContainsAny(value, "\r\n") {
		header.Set(name, value)
	}
}

func valueOr(value, fallback string) string {
	if value = strings.TrimSpace(value); value != "" && len(value) <= maxHeaderValue && !strings.ContainsAny(value, "\r\n") {
		return value
	}

	return fallback
}

func classify(ctx context.Context, err error) string {
	var netErr net.Error

	switch {
	case strings.Contains(err.Error(), "blocked_address"):
		return "blocked_address"
	case strings.Contains(err.Error(), "dns_failed"):
		return "dns_failed"
	case strings.Contains(err.Error(), "connect_failed"):
		return "connect_failed"
	case errors.Is(ctx.Err(), context.DeadlineExceeded) || (errors.As(err, &netErr) && netErr.Timeout()):
		return "timeout"
	case strings.Contains(err.Error(), "tls:") || strings.Contains(err.Error(), "x509:"):
		return "tls_failed"
	default:
		return "request_failed"
	}
}
