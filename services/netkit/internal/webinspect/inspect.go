// Package webinspect fetches a public URL and reports what a browser would see: the redirect chain, the
// response headers and the TLS certificate of every hop. It is the only code in netkit that connects to
// user-chosen hosts, so every connection is checked against the public internet at dial time.
package webinspect

import (
	"context"
	"crypto/ecdsa"
	"crypto/ed25519"
	"crypto/rsa"
	"crypto/sha256"
	"crypto/tls"
	"crypto/x509"
	"encoding/hex"
	"errors"
	"fmt"
	"net"
	"net/http"
	"net/netip"
	"net/url"
	"strings"
	"time"
)

const (
	maxRedirects    = 5
	maxHeaderCount  = 60
	maxHeaderLength = 400
	maxURLLength    = 2048
	userAgent       = "HelpMeDev-Inspect/1.0 (+https://github.com/helpmedev)"
)

// ErrInvalidURL is returned for URLs that may not be inspected (scheme, port, credentials, literal IPs, internal names).
var ErrInvalidURL = errors.New("url must be a public http(s) address on port 80, 443, 8080 or 8443")

// Resolver resolves hostnames; *net.Resolver satisfies it.
type Resolver interface {
	LookupNetIP(ctx context.Context, network, host string) ([]netip.Addr, error)
}

// Config tunes the inspector.
type Config struct {
	Resolver Resolver
	// Timeout bounds the whole inspection (all hops).
	Timeout time.Duration
	// Allow overrides the public-address check. Tests only; nil means IsPublic.
	Allow func(netip.Addr) bool
	// TLSRoots overrides the system roots used to verify certificates. Tests only.
	TLSRoots *x509.CertPool
	// Now is the clock used for certificate validity.
	Now func() time.Time
	// AnyPort lifts the port allow-list. Tests only (httptest listens on random ports).
	AnyPort bool
}

// Service performs inspections.
type Service struct{ cfg Config }

func NewService(cfg Config) *Service {
	if cfg.Resolver == nil {
		cfg.Resolver = net.DefaultResolver
	}
	if cfg.Timeout <= 0 {
		cfg.Timeout = 12 * time.Second
	}
	if cfg.Allow == nil {
		cfg.Allow = IsPublic
	}
	if cfg.Now == nil {
		cfg.Now = time.Now
	}

	return &Service{cfg: cfg}
}

// Result is the JSON contract of the inspection.
type Result struct {
	URL        string `json:"url"`
	FinalURL   string `json:"final_url"`
	Hops       []Hop  `json:"hops"`
	DurationMs int64  `json:"duration_ms"`
	// TooManyRedirects is true when the chain was cut after maxRedirects hops.
	TooManyRedirects bool `json:"too_many_redirects"`
}

// Hop is one request in the chain.
type Hop struct {
	URL        string            `json:"url"`
	Status     int               `json:"status,omitempty"`
	StatusText string            `json:"status_text,omitempty"`
	Protocol   string            `json:"protocol,omitempty"`
	DurationMs int64             `json:"duration_ms"`
	Headers    map[string]string `json:"headers,omitempty"`
	Location   string            `json:"location,omitempty"`
	TLS        *TLSInfo          `json:"tls,omitempty"`
	// Error is a stable code: blocked_address, dns_failed, connect_failed, tls_failed, timeout, request_failed.
	Error string `json:"error,omitempty"`
}

// TLSInfo describes the negotiated session and the leaf certificate.
type TLSInfo struct {
	Version      string    `json:"version"`
	CipherSuite  string    `json:"cipher_suite"`
	Trusted      bool      `json:"trusted"`
	VerifyError  string    `json:"verify_error,omitempty"`
	Subject      string    `json:"subject"`
	Issuer       string    `json:"issuer"`
	NotBefore    time.Time `json:"not_before"`
	NotAfter     time.Time `json:"not_after"`
	DaysLeft     int       `json:"days_left"`
	DNSNames     []string  `json:"dns_names"`
	KeyType      string    `json:"key_type"`
	SignatureAlg string    `json:"signature_algorithm"`
	Serial       string    `json:"serial"`
	SHA256       string    `json:"sha256"`
	ChainLength  int       `json:"chain_length"`
}

var allowedPorts = map[string]bool{"": true, "80": true, "443": true, "8080": true, "8443": true}

// Parse validates the input and returns the normalized URL.
func Parse(raw string) (*url.URL, error) { return parse(raw, false) }

// ParseWith is Parse with the port allow-list optionally lifted (tests only: httptest listens on random ports).
// Sibling packages that connect to user-chosen sites use it so the whole service shares one URL policy.
func ParseWith(raw string, anyPort bool) (*url.URL, error) { return parse(raw, anyPort) }

func parse(raw string, anyPort bool) (*url.URL, error) {
	raw = strings.TrimSpace(raw)

	if raw == "" || len(raw) > maxURLLength {
		return nil, ErrInvalidURL
	}
	if !strings.Contains(raw, "://") {
		raw = "https://" + raw
	}

	u, err := url.Parse(raw)
	if err != nil || (u.Scheme != "http" && u.Scheme != "https") || u.User != nil || u.Host == "" || (!anyPort && !allowedPorts[u.Port()]) {
		return nil, ErrInvalidURL
	}

	host := strings.ToLower(u.Hostname())

	if _, err := netip.ParseAddr(host); err == nil || !validHost(host) {
		return nil, ErrInvalidURL
	}

	u.Fragment = ""

	return u, nil
}

func validHost(host string) bool {
	if len(host) > 253 || !strings.Contains(host, ".") {
		return false
	}

	for _, label := range strings.Split(host, ".") {
		if label == "" || len(label) > 63 || strings.HasPrefix(label, "-") || strings.HasSuffix(label, "-") {
			return false
		}
		for _, r := range label {
			if (r < 'a' || r > 'z') && (r < '0' || r > '9') && r != '-' {
				return false
			}
		}
	}

	tld := host[strings.LastIndexByte(host, '.')+1:]

	// A numeric last label would be an IPv4 literal in disguise (0x7f.1, 127.1).
	if !strings.ContainsAny(tld, "abcdefghijklmnopqrstuvwxyz") {
		return false
	}

	switch tld {
	case "localhost", "local", "localdomain", "internal", "intranet", "lan", "home", "corp", "private", "test", "invalid", "example", "onion", "arpa":
		return false
	}

	return true
}

// Inspect follows redirects manually (so every hop is validated and reported) and never reads response bodies.
func (s *Service) Inspect(ctx context.Context, raw string) (Result, error) {
	target, err := parse(raw, s.cfg.AnyPort)
	if err != nil {
		return Result{}, err
	}

	ctx, cancel := context.WithTimeout(ctx, s.cfg.Timeout)
	defer cancel()

	started := time.Now()
	result := Result{URL: target.String()}
	current := target

	for hop := 0; hop <= maxRedirects; hop++ {
		entry, next := s.fetch(ctx, current)
		result.Hops = append(result.Hops, entry)

		if next == nil {
			break
		}
		if hop == maxRedirects {
			result.TooManyRedirects = true

			break
		}

		parsed, err := parse(next.String(), s.cfg.AnyPort)
		if err != nil {
			result.Hops[len(result.Hops)-1].Error = "blocked_redirect"

			break
		}
		current = parsed
	}

	result.FinalURL = result.Hops[len(result.Hops)-1].URL
	result.DurationMs = time.Since(started).Milliseconds()

	return result, nil
}

func (s *Service) fetch(ctx context.Context, target *url.URL) (Hop, *url.URL) {
	started := time.Now()
	hop := Hop{URL: target.String()}
	done := func() Hop {
		hop.DurationMs = time.Since(started).Milliseconds()

		return hop
	}

	transport := &http.Transport{
		DialContext:            s.dial,
		DisableKeepAlives:      true,
		ForceAttemptHTTP2:      false,
		TLSHandshakeTimeout:    6 * time.Second,
		ResponseHeaderTimeout:  8 * time.Second,
		MaxResponseHeaderBytes: 32 << 10,
		// Verification is done below so an untrusted certificate can still be reported.
		TLSClientConfig: &tls.Config{InsecureSkipVerify: true, ServerName: target.Hostname()}, //nolint:gosec // see above
	}
	defer transport.CloseIdleConnections()

	client := &http.Client{
		Transport:     transport,
		CheckRedirect: func(*http.Request, []*http.Request) error { return http.ErrUseLastResponse },
	}

	req, err := http.NewRequestWithContext(ctx, http.MethodGet, target.String(), nil)
	if err != nil {
		hop.Error = "request_failed"

		return done(), nil
	}

	req.Header.Set("User-Agent", userAgent)
	req.Header.Set("Accept", "*/*")

	resp, err := client.Do(req)
	if err != nil {
		hop.Error = classify(ctx, err)

		return done(), nil
	}
	// The body is never read: closing it drops the connection.
	_ = resp.Body.Close()

	hop.Status = resp.StatusCode
	hop.StatusText = http.StatusText(resp.StatusCode)
	hop.Protocol = resp.Proto
	hop.Headers = flatten(resp.Header)

	if resp.TLS != nil {
		hop.TLS = s.describeTLS(resp.TLS, target.Hostname())
	}

	if resp.StatusCode >= 300 && resp.StatusCode < 400 {
		if location, err := resp.Location(); err == nil {
			hop.Location = location.String()

			return done(), location
		}
	}

	return done(), nil
}

// dial is the dialer used for user-chosen URLs.
func (s *Service) dial(ctx context.Context, network, address string) (net.Conn, error) {
	return DialPublic(ctx, s.cfg.Resolver, s.cfg.Allow, network, address)
}

// DialPublic resolves the name itself and connects only to addresses that `allow` accepts (IsPublic in production),
// so a hostname that points to an internal address, or changes its answer between checks, cannot reach the private
// network. Every outbound client of netkit that talks to a user-influenced host must dial through it (ADR 0017).
func DialPublic(ctx context.Context, resolver Resolver, allow func(netip.Addr) bool, network, address string) (net.Conn, error) {
	host, port, err := net.SplitHostPort(address)
	if err != nil {
		return nil, err
	}

	addrs, err := resolver.LookupNetIP(ctx, "ip", host)
	if err != nil || len(addrs) == 0 {
		return nil, &dialError{code: "dns_failed"}
	}

	dialer := net.Dialer{Timeout: 5 * time.Second}
	blocked := false

	for _, addr := range addrs {
		if !allow(addr) {
			blocked = true

			continue
		}

		conn, err := dialer.DialContext(ctx, network, net.JoinHostPort(addr.String(), port))
		if err == nil {
			return conn, nil
		}
	}

	if blocked {
		return nil, &dialError{code: "blocked_address"}
	}

	return nil, &dialError{code: "connect_failed"}
}

type dialError struct{ code string }

func (e *dialError) Error() string { return e.code }

func classify(ctx context.Context, err error) string {
	var dial *dialError

	switch {
	case errors.As(err, &dial):
		return dial.code
	case errors.Is(ctx.Err(), context.DeadlineExceeded) || isTimeout(err):
		return "timeout"
	case strings.Contains(err.Error(), "tls:") || strings.Contains(err.Error(), "x509:"):
		return "tls_failed"
	default:
		return "request_failed"
	}
}

func isTimeout(err error) bool {
	var netErr net.Error

	return errors.As(err, &netErr) && netErr.Timeout()
}

// flatten keeps the response headers readable and bounded.
func flatten(header http.Header) map[string]string {
	out := make(map[string]string, len(header))

	for name, values := range header {
		if len(out) >= maxHeaderCount {
			break
		}

		value := strings.Join(values, ", ")
		if len(value) > maxHeaderLength {
			value = value[:maxHeaderLength] + "…"
		}

		out[strings.ToLower(name)] = value
	}

	return out
}

func (s *Service) describeTLS(state *tls.ConnectionState, host string) *TLSInfo {
	if len(state.PeerCertificates) == 0 {
		return nil
	}

	leaf := state.PeerCertificates[0]
	now := s.cfg.Now()
	intermediates := x509.NewCertPool()

	for _, cert := range state.PeerCertificates[1:] {
		intermediates.AddCert(cert)
	}

	info := &TLSInfo{
		Version:      tls.VersionName(state.Version),
		CipherSuite:  tls.CipherSuiteName(state.CipherSuite),
		Subject:      leaf.Subject.String(),
		Issuer:       leaf.Issuer.String(),
		NotBefore:    leaf.NotBefore.UTC(),
		NotAfter:     leaf.NotAfter.UTC(),
		DaysLeft:     int(leaf.NotAfter.Sub(now).Hours() / 24),
		DNSNames:     append([]string{}, leaf.DNSNames...),
		KeyType:      keyType(leaf),
		SignatureAlg: leaf.SignatureAlgorithm.String(),
		Serial:       leaf.SerialNumber.Text(16),
		ChainLength:  len(state.PeerCertificates),
	}

	fingerprint := sha256.Sum256(leaf.Raw)
	info.SHA256 = hex.EncodeToString(fingerprint[:])

	_, err := leaf.Verify(x509.VerifyOptions{DNSName: host, Intermediates: intermediates, Roots: s.cfg.TLSRoots, CurrentTime: now})
	info.Trusted = err == nil

	if err != nil {
		info.VerifyError = err.Error()
	}

	return info
}

func keyType(cert *x509.Certificate) string {
	switch key := cert.PublicKey.(type) {
	case *rsa.PublicKey:
		return fmt.Sprintf("RSA %d", key.N.BitLen())
	case *ecdsa.PublicKey:
		return "ECDSA " + key.Curve.Params().Name
	case ed25519.PublicKey:
		return "Ed25519"
	default:
		return cert.PublicKeyAlgorithm.String()
	}
}
