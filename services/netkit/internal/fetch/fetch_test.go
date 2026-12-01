package fetch

import (
	"context"
	"errors"
	"net"
	"net/http"
	"net/http/httptest"
	"net/netip"
	"net/url"
	"strings"
	"testing"
	"time"
)

type fixedResolver struct{ addr netip.Addr }

func (r fixedResolver) LookupNetIP(context.Context, string, string) ([]netip.Addr, error) {
	return []netip.Addr{r.addr}, nil
}

func allowAll(netip.Addr) bool { return true }

// newService returns a service whose every hostname resolves to the TLS test server.
func newService(t *testing.T, server *httptest.Server, tweak func(*Config)) *Service {
	t.Helper()

	pool := server.Client().Transport.(*http.Transport).TLSClientConfig.RootCAs
	cfg := Config{
		Resolver: fixedResolver{addr: netip.MustParseAddr("127.0.0.1")},
		Allow:    allowAll,
		TLSRoots: pool,
		AnyPort:  true,
		Timeout:  5 * time.Second,
	}

	if tweak != nil {
		tweak(&cfg)
	}

	return NewService(cfg)
}

// hostURL builds https://<host>:<server port><path>; the test certificate is valid for example.com.
func hostURL(t *testing.T, server *httptest.Server, host, path string) string {
	t.Helper()

	u, err := url.Parse(server.URL)
	if err != nil {
		t.Fatal(err)
	}

	_, port, _ := net.SplitHostPort(u.Host)

	return "https://" + host + ":" + port + path
}

func TestFetchReturnsBodyAndMetadata(t *testing.T) {
	server := httptest.NewTLSServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if r.Header.Get("If-None-Match") != `"abc"` || r.Header.Get("Authorization") != "Bearer secret" {
			t.Errorf("headers not forwarded: %v", r.Header)
		}
		if !strings.HasPrefix(r.UserAgent(), "HelpMeDev-Content/") {
			t.Errorf("unexpected user agent %q", r.UserAgent())
		}

		w.Header().Set("Content-Type", "application/json; charset=utf-8")
		w.Header().Set("ETag", `"def"`)
		w.Header().Set("X-RateLimit-Remaining", "42")
		_, _ = w.Write([]byte(`{"ok":true}`))
	}))
	defer server.Close()

	result, err := newService(t, server, nil).Fetch(context.Background(), Request{
		URL:          hostURL(t, server, "example.com", "/feed"),
		AllowedHosts: []string{"Example.com"},
		Headers:      Headers{Authorization: "Bearer secret", IfNoneMatch: `"abc"`},
	})
	if err != nil {
		t.Fatalf("unexpected error: %v", err)
	}

	if result.Status != 200 || result.Body != `{"ok":true}` || result.ContentType != "application/json" || result.ETag != `"def"` {
		t.Fatalf("unexpected result: %+v", result)
	}
	if result.RateRemaining == nil || *result.RateRemaining != 42 {
		t.Fatalf("rate limit not reported: %+v", result)
	}
}

func TestFetchPassesThrough304And429WithoutBody(t *testing.T) {
	server := httptest.NewTLSServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if r.URL.Path == "/limited" {
			w.Header().Set("Retry-After", "30")
			w.Header().Set("Content-Type", "text/html")
			w.WriteHeader(http.StatusTooManyRequests)
			_, _ = w.Write([]byte("<html>slow down</html>"))

			return
		}

		w.WriteHeader(http.StatusNotModified)
	}))
	defer server.Close()

	service := newService(t, server, nil)

	notModified, err := service.Fetch(context.Background(), Request{URL: hostURL(t, server, "example.com", "/"), AllowedHosts: []string{"example.com"}})
	if err != nil || notModified.Status != 304 || notModified.Body != "" {
		t.Fatalf("304 must pass through: %+v, %v", notModified, err)
	}

	limited, err := service.Fetch(context.Background(), Request{URL: hostURL(t, server, "example.com", "/limited"), AllowedHosts: []string{"example.com"}})
	if err != nil || limited.Status != 429 || limited.Body != "" || limited.RetryAfter == nil || *limited.RetryAfter != 30 {
		t.Fatalf("429 must pass through with Retry-After: %+v, %v", limited, err)
	}
}

func TestFetchRejectsInvalidRequests(t *testing.T) {
	service := NewService(Config{})
	cases := map[string]Request{
		"http scheme":      {URL: "http://example.com/feed", AllowedHosts: []string{"example.com"}},
		"other port":       {URL: "https://example.com:8443/feed", AllowedHosts: []string{"example.com"}},
		"credentials":      {URL: "https://user:pass@example.com/", AllowedHosts: []string{"example.com"}},
		"ip literal":       {URL: "https://127.0.0.1/", AllowedHosts: []string{"127.0.0.1"}},
		"no allow-list":    {URL: "https://example.com/"},
		"bad allowed host": {URL: "https://example.com/", AllowedHosts: []string{"example.com/evil"}},
		"empty url":        {AllowedHosts: []string{"example.com"}},
		"file scheme":      {URL: "file:///etc/passwd", AllowedHosts: []string{"example.com"}},
		"too many hosts":   {URL: "https://example.com/", AllowedHosts: strings.Split("a.a,b.a,c.a,d.a,e.a,f.a,g.a,h.a,i.a", ",")},
	}

	for name, req := range cases {
		if _, err := service.Fetch(context.Background(), req); !errors.Is(err, ErrInvalidRequest) {
			t.Errorf("%s: want ErrInvalidRequest, got %v", name, err)
		}
	}
}

func TestFetchRejectsHostOutsideAllowList(t *testing.T) {
	_, err := NewService(Config{}).Fetch(context.Background(), Request{URL: "https://evil.example/feed", AllowedHosts: []string{"example.com"}})
	if !errors.Is(err, ErrHostNotAllowed) {
		t.Fatalf("want ErrHostNotAllowed, got %v", err)
	}
}

func TestFetchBlocksPrivateAddresses(t *testing.T) {
	server := httptest.NewTLSServer(http.HandlerFunc(func(http.ResponseWriter, *http.Request) {
		t.Error("the private address must never be contacted")
	}))
	defer server.Close()

	// Allow is left at its default (public addresses only) while the name resolves to loopback.
	service := newService(t, server, func(cfg *Config) { cfg.Allow = nil })

	_, err := service.Fetch(context.Background(), Request{URL: hostURL(t, server, "example.com", "/"), AllowedHosts: []string{"example.com"}})

	var upstream *UpstreamError
	if !errors.As(err, &upstream) || upstream.Code != "blocked_address" || !errors.Is(err, ErrUpstream) {
		t.Fatalf("want blocked_address upstream error, got %v", err)
	}
}

func TestFetchRevalidatesRedirects(t *testing.T) {
	var server *httptest.Server

	server = httptest.NewTLSServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		switch r.URL.Path {
		case "/to-evil":
			http.Redirect(w, r, "https://evil.example/", http.StatusFound)
		case "/to-http":
			http.Redirect(w, r, "http://example.com/", http.StatusFound)
		case "/hop":
			http.Redirect(w, r, "/final", http.StatusFound)
		case "/loop":
			http.Redirect(w, r, "/loop", http.StatusFound)
		case "/final":
			if r.Header.Get("Authorization") == "" {
				t.Error("credentials must follow a redirect on the same host")
			}
			w.Header().Set("Content-Type", "application/xml")
			_, _ = w.Write([]byte("<a/>"))
		}
	}))
	defer server.Close()

	service := newService(t, server, nil)
	req := func(path string) Request {
		return Request{URL: hostURL(t, server, "example.com", path), AllowedHosts: []string{"example.com"}, Headers: Headers{Authorization: "Bearer x"}}
	}

	for _, path := range []string{"/to-evil", "/to-http"} {
		if _, err := service.Fetch(context.Background(), req(path)); !errors.Is(err, ErrHostNotAllowed) {
			t.Errorf("%s: want ErrHostNotAllowed, got %v", path, err)
		}
	}

	if result, err := service.Fetch(context.Background(), req("/hop")); err != nil || result.Body != "<a/>" {
		t.Errorf("a same-host redirect must be followed: %+v, %v", result, err)
	}

	var upstream *UpstreamError
	if _, err := service.Fetch(context.Background(), req("/loop")); !errors.As(err, &upstream) || upstream.Code != "too_many_redirects" {
		t.Errorf("a redirect loop must stop: %v", err)
	}
}

func TestFetchDropsCredentialsOnAnotherAllowedHost(t *testing.T) {
	var server *httptest.Server

	server = httptest.NewTLSServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if r.Host != "" && strings.HasPrefix(r.Host, "other.example.com") {
			if r.Header.Get("Authorization") != "" {
				t.Error("credentials must not follow a redirect to another host")
			}
			w.Header().Set("Content-Type", "application/json")
			_, _ = w.Write([]byte("{}"))

			return
		}

		http.Redirect(w, r, hostURL(t, server, "other.example.com", "/"), http.StatusFound)
	}))
	defer server.Close()

	_, err := newService(t, server, nil).Fetch(context.Background(), Request{
		URL:          hostURL(t, server, "example.com", "/"),
		AllowedHosts: []string{"example.com", "other.example.com"},
		Headers:      Headers{Authorization: "Bearer secret"},
	})
	if err != nil {
		t.Fatalf("unexpected error: %v", err)
	}
}

func TestFetchEnforcesSizeAndContentType(t *testing.T) {
	server := httptest.NewTLSServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if r.URL.Path == "/html" {
			w.Header().Set("Content-Type", "text/html")
			_, _ = w.Write([]byte("<html></html>"))

			return
		}

		w.Header().Set("Content-Type", "application/vnd.github+json")
		_, _ = w.Write([]byte(strings.Repeat("a", 2048)))
	}))
	defer server.Close()

	service := newService(t, server, func(cfg *Config) { cfg.MaxBytes = 1024 })
	req := func(path string) Request {
		return Request{URL: hostURL(t, server, "example.com", path), AllowedHosts: []string{"example.com"}}
	}

	if _, err := service.Fetch(context.Background(), req("/big")); !errors.Is(err, ErrTooLarge) {
		t.Errorf("want ErrTooLarge, got %v", err)
	}
	if _, err := service.Fetch(context.Background(), req("/html")); !errors.Is(err, ErrUnsupportedContent) {
		t.Errorf("want ErrUnsupportedContent, got %v", err)
	}
}

func TestSupportedContentTypes(t *testing.T) {
	for _, accepted := range []string{"application/json", "application/rss+xml", "application/atom+xml", "text/xml", "application/vnd.github+json", "application/hal+xml"} {
		if !supportedContent(accepted) {
			t.Errorf("%s should be accepted", accepted)
		}
	}

	for _, rejected := range []string{"text/html", "application/octet-stream", "image/png", "text/plain", ""} {
		if supportedContent(rejected) {
			t.Errorf("%s should be rejected", rejected)
		}
	}
}

func TestRetryAfterParsesSecondsAndDates(t *testing.T) {
	if got := retryAfter("120"); got == nil || *got != 120 {
		t.Errorf("seconds: %v", got)
	}
	if got := retryAfter(time.Now().Add(time.Hour).UTC().Format(http.TimeFormat)); got == nil || *got < 3500 || *got > 3600 {
		t.Errorf("http date: %v", got)
	}
	if retryAfter("soon") != nil || retryAfter("") != nil || retryAfter("-5") != nil {
		t.Error("garbage must be ignored")
	}
}
