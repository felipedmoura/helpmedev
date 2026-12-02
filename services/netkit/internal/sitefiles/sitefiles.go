// Package sitefiles reads the public files that describe a website to crawlers, search engines and security
// researchers: the home page, robots.txt, sitemap.xml, security.txt and llms.txt.
//
// It connects to user-chosen hosts, so it follows the same rules as webinspect (ADR 0017): public hostnames on web ports
// only, every connection dialed through webinspect.DialPublic, redirects re-validated. Only a fixed list of paths on
// the site's own origin is requested (never a user-supplied path), bodies are bounded, only text-like content types
// are returned, and a body is returned as text for the caller to display, never interpreted here.
package sitefiles

import (
	"context"
	"errors"
	"io"
	"net"
	"net/http"
	"net/netip"
	"net/url"
	"strings"
	"sync"
	"time"

	"helpmedev/netkit/internal/webinspect"
)

const (
	maxRedirects = 3
	userAgent    = "HelpMeDev-SiteFiles/1.0 (+https://github.com/helpmedev)"
	// maxHome bounds the home page: the head of a document is what matters, and crawlers read about this much.
	maxHome = 256 << 10
	maxFile = 128 << 10
)

// ErrInvalidURL is returned for addresses that may not be inspected.
var ErrInvalidURL = webinspect.ErrInvalidURL

// target is one file to read. Paths are constants, never derived from user input.
type target struct {
	name string
	path string
	max  int64
}

var targets = []target{
	{"home", "/", maxHome},
	{"robots", "/robots.txt", maxFile},
	{"sitemap", "/sitemap.xml", maxFile},
	{"security", "/.well-known/security.txt", maxFile},
	{"llms", "/llms.txt", maxFile},
}

// Config tunes the service.
type Config struct {
	Resolver webinspect.Resolver
	// Timeout bounds the whole operation (all files, in parallel).
	Timeout time.Duration
	// Allow overrides the public-address check. Tests only; nil means webinspect.IsPublic.
	Allow func(netip.Addr) bool
	// AnyPort lifts the port allow-list. Tests only.
	AnyPort bool
	// Client overrides the HTTP client. Tests only (to trust a test certificate).
	Client func(dial func(ctx context.Context, network, address string) (net.Conn, error)) *http.Client
}

// Service reads site files.
type Service struct{ cfg Config }

func NewService(cfg Config) *Service {
	if cfg.Resolver == nil {
		cfg.Resolver = net.DefaultResolver
	}
	if cfg.Timeout <= 0 {
		cfg.Timeout = 12 * time.Second
	}
	if cfg.Allow == nil {
		cfg.Allow = webinspect.IsPublic
	}

	return &Service{cfg: cfg}
}

// Result is the JSON contract.
type Result struct {
	Origin     string `json:"origin"`
	DurationMs int64  `json:"duration_ms"`
	Files      []File `json:"files"`
}

// File is the outcome of reading one path.
type File struct {
	Name        string `json:"name"`
	Path        string `json:"path"`
	FinalURL    string `json:"final_url,omitempty"`
	Status      int    `json:"status,omitempty"`
	ContentType string `json:"content_type,omitempty"`
	// Bytes is how much of the body was read; Truncated is true when more was available.
	Bytes     int  `json:"bytes"`
	Truncated bool `json:"truncated"`
	// Body is the text of a 2xx response with a text-like content type, otherwise empty.
	Body string `json:"body,omitempty"`
	// Error is a stable code: dns_failed, blocked_address, connect_failed, tls_failed, timeout, blocked_redirect,
	// too_many_redirects, unsupported_content, request_failed.
	Error      string `json:"error,omitempty"`
	DurationMs int64  `json:"duration_ms"`
}

// Read validates the address, then reads every file in parallel from the origin of the URL.
func (s *Service) Read(ctx context.Context, raw string) (Result, error) {
	parsed, err := webinspect.ParseWith(raw, s.cfg.AnyPort)
	if err != nil {
		return Result{}, err
	}

	origin := &url.URL{Scheme: parsed.Scheme, Host: parsed.Host}

	ctx, cancel := context.WithTimeout(ctx, s.cfg.Timeout)
	defer cancel()

	started := time.Now()
	result := Result{Origin: origin.String(), Files: make([]File, len(targets))}

	var wg sync.WaitGroup

	for i, t := range targets {
		wg.Add(1)

		go func() {
			defer wg.Done()

			result.Files[i] = s.read(ctx, origin, t)
		}()
	}

	wg.Wait()

	result.DurationMs = time.Since(started).Milliseconds()

	return result, nil
}

func (s *Service) dial(ctx context.Context, network, address string) (net.Conn, error) {
	return webinspect.DialPublic(ctx, s.cfg.Resolver, s.cfg.Allow, network, address)
}

var errBlockedRedirect = errors.New("blocked_redirect")
var errTooManyRedirects = errors.New("too_many_redirects")

func (s *Service) client() *http.Client {
	if s.cfg.Client != nil {
		client := s.cfg.Client(s.dial)
		client.CheckRedirect = s.checkRedirect

		return client
	}

	return &http.Client{
		Transport: &http.Transport{
			DialContext:            s.dial,
			DisableKeepAlives:      true,
			TLSHandshakeTimeout:    6 * time.Second,
			ResponseHeaderTimeout:  8 * time.Second,
			MaxResponseHeaderBytes: 32 << 10,
		},
		CheckRedirect: s.checkRedirect,
	}
}

// checkRedirect applies the inspector's URL rules to every hop, so a redirect cannot lead to a forbidden target.
func (s *Service) checkRedirect(req *http.Request, via []*http.Request) error {
	if len(via) > maxRedirects {
		return errTooManyRedirects
	}

	if _, err := webinspect.ParseWith(req.URL.String(), s.cfg.AnyPort); err != nil {
		return errBlockedRedirect
	}

	return nil
}

func (s *Service) read(ctx context.Context, origin *url.URL, t target) File {
	started := time.Now()
	file := File{Name: t.name, Path: t.path}
	done := func() File {
		file.DurationMs = time.Since(started).Milliseconds()

		return file
	}

	target := *origin
	target.Path = t.path

	req, err := http.NewRequestWithContext(ctx, http.MethodGet, target.String(), nil)
	if err != nil {
		file.Error = "request_failed"

		return done()
	}

	req.Header.Set("User-Agent", userAgent)
	req.Header.Set("Accept", "text/plain, text/html, application/xml, text/xml;q=0.9, */*;q=0.1")

	client := s.client()
	if transport, ok := client.Transport.(*http.Transport); ok {
		defer transport.CloseIdleConnections()
	}

	resp, err := client.Do(req)
	if err != nil {
		file.Error = classify(ctx, err)

		return done()
	}
	defer resp.Body.Close()

	file.Status = resp.StatusCode
	file.FinalURL = resp.Request.URL.String()
	file.ContentType = mediaType(resp.Header.Get("Content-Type"))

	if resp.StatusCode < 200 || resp.StatusCode > 299 {
		return done()
	}

	if !textLike(file.ContentType) {
		file.Error = "unsupported_content"

		return done()
	}

	// Read one byte more than allowed to know whether the body was cut. The limit applies after decompression.
	body, err := io.ReadAll(io.LimitReader(resp.Body, t.max+1))
	if err != nil && len(body) == 0 {
		file.Error = classify(ctx, err)

		return done()
	}

	if int64(len(body)) > t.max {
		body = body[:t.max]
		file.Truncated = true
	}

	file.Bytes = len(body)
	file.Body = sanitize(body)

	return done()
}

// mediaType keeps only the type, dropping parameters such as charset.
func mediaType(header string) string {
	value, _, _ := strings.Cut(header, ";")

	return strings.ToLower(strings.TrimSpace(value))
}

// textLike accepts content that is text for people or markup for crawlers. Anything else (images, archives, binaries,
// PDF) is never returned.
func textLike(contentType string) bool {
	switch {
	case strings.HasPrefix(contentType, "text/"):
		return true
	case contentType == "application/xml", contentType == "application/json", contentType == "application/xhtml+xml",
		contentType == "application/atom+xml", contentType == "application/rss+xml":
		return true
	case strings.HasSuffix(contentType, "+xml"):
		return true
	default:
		return false
	}
}

// sanitize makes the body safe to carry as JSON text: valid UTF-8 and no NUL bytes.
func sanitize(body []byte) string {
	return strings.ReplaceAll(strings.ToValidUTF8(string(body), "�"), "\x00", "")
}

func classify(ctx context.Context, err error) string {
	var netErr net.Error

	switch {
	case errors.Is(err, errBlockedRedirect):
		return "blocked_redirect"
	case errors.Is(err, errTooManyRedirects):
		return "too_many_redirects"
	case errors.Is(ctx.Err(), context.DeadlineExceeded) || (errors.As(err, &netErr) && netErr.Timeout()):
		return "timeout"
	}

	text := err.Error()

	for _, code := range []string{"dns_failed", "blocked_address", "connect_failed"} {
		if strings.Contains(text, code) {
			return code
		}
	}

	if strings.Contains(text, "tls:") || strings.Contains(text, "x509:") {
		return "tls_failed"
	}

	return "request_failed"
}
