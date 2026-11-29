package webinspect

import (
	"context"
	"crypto/x509"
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

func allowLoopback(addr netip.Addr) bool { return addr.IsLoopback() }

func TestIsPublic(t *testing.T) {
	public := []string{"1.1.1.1", "8.8.8.8", "93.184.215.14", "2606:4700:4700::1111", "::ffff:8.8.8.8"}
	blocked := []string{
		"127.0.0.1", "10.0.0.1", "172.16.5.4", "192.168.1.1", "169.254.169.254", "100.64.0.1", "0.0.0.0",
		"224.0.0.1", "255.255.255.255", "192.0.2.10", "198.18.0.1", "::1", "fe80::1", "fc00::1", "fd12::1",
		"::", "ff02::1", "::ffff:127.0.0.1", "::ffff:10.0.0.1", "64:ff9b::7f00:1", "2001:db8::1", "2002:7f00:1::1",
	}

	for _, text := range public {
		if !IsPublic(netip.MustParseAddr(text)) {
			t.Errorf("%s should be public", text)
		}
	}
	for _, text := range blocked {
		if IsPublic(netip.MustParseAddr(text)) {
			t.Errorf("%s must be blocked", text)
		}
	}
}

func TestParse(t *testing.T) {
	valid := map[string]string{
		"example.org":                        "https://example.org",
		" HTTP://Example.org:8080/a ":        "http://example.org:8080/a",
		"https://sub.example.org/p?q=1#frag": "https://sub.example.org/p?q=1",
	}

	for input, want := range valid {
		u, err := Parse(input)
		if err != nil {
			t.Errorf("%q: unexpected error %v", input, err)

			continue
		}
		if got := u.String(); !strings.EqualFold(got, want) {
			t.Errorf("%q: got %s, want %s", input, got, want)
		}
	}

	invalid := []string{
		"", "ftp://example.org", "file:///etc/passwd", "gopher://example.org", "https://user:pw@example.org",
		"http://127.0.0.1", "http://[::1]/", "http://10.0.0.1:80", "http://localhost", "http://intranet",
		"http://app.internal", "http://nas.local", "http://example.org:22", "http://example.org:6379",
		"http://2130706433", "http://0x7f.1", "http://127.1", "http://exa mple.org", "http://-bad.org",
		"http://a..org", "https://" + strings.Repeat("a", 64) + ".org", "http://example.org/" + strings.Repeat("x", 3000),
	}

	for _, input := range invalid {
		if _, err := Parse(input); err == nil {
			t.Errorf("%q should be rejected", input)
		}
	}
}

func newService(addr string, tweak func(*Config)) (*Service, string) {
	cfg := Config{Resolver: fixedResolver{netip.MustParseAddr(addr)}, Allow: allowLoopback, AnyPort: true, Timeout: 5 * time.Second}

	if tweak != nil {
		tweak(&cfg)
	}

	return NewService(cfg), ""
}

func hostPort(t *testing.T, server *httptest.Server) string {
	t.Helper()

	u, err := url.Parse(server.URL)
	if err != nil {
		t.Fatal(err)
	}

	return u.Port()
}

func TestInspectFollowsRedirectsAndReportsHeaders(t *testing.T) {
	mux := http.NewServeMux()
	mux.HandleFunc("/a", func(w http.ResponseWriter, r *http.Request) { http.Redirect(w, r, "/b", http.StatusMovedPermanently) })
	mux.HandleFunc("/b", func(w http.ResponseWriter, _ *http.Request) {
		w.Header().Set("X-Test", "yes")
		w.Header().Set("Strict-Transport-Security", "max-age=1")
		_, _ = w.Write([]byte(strings.Repeat("body", 1000)))
	})

	server := httptest.NewServer(mux)
	defer server.Close()

	service, _ := newService("127.0.0.1", nil)
	result, err := service.Inspect(context.Background(), "http://example.org:"+hostPort(t, server)+"/a")
	if err != nil {
		t.Fatal(err)
	}

	if len(result.Hops) != 2 || result.Hops[0].Status != 301 || result.Hops[1].Status != 200 {
		t.Fatalf("unexpected chain: %+v", result.Hops)
	}
	if !strings.HasSuffix(result.Hops[0].Location, "/b") || !strings.HasSuffix(result.FinalURL, "/b") {
		t.Errorf("redirect not followed: %+v", result)
	}
	if result.Hops[1].Headers["x-test"] != "yes" || result.Hops[1].Headers["strict-transport-security"] != "max-age=1" {
		t.Errorf("headers missing: %+v", result.Hops[1].Headers)
	}
	if result.Hops[1].TLS != nil {
		t.Error("plain http must not report tls")
	}
}

func TestInspectBlocksNonPublicAddresses(t *testing.T) {
	server := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, _ *http.Request) { _, _ = w.Write([]byte("secret")) }))
	defer server.Close()

	reached := false
	server.Config.Handler = http.HandlerFunc(func(http.ResponseWriter, *http.Request) { reached = true })

	service, _ := newService("127.0.0.1", func(c *Config) { c.Allow = nil })
	result, err := service.Inspect(context.Background(), "http://example.org:"+hostPort(t, server))
	if err != nil {
		t.Fatal(err)
	}

	if got := result.Hops[0].Error; got != "blocked_address" {
		t.Errorf("error = %q, want blocked_address", got)
	}
	if reached {
		t.Error("the private server must never be contacted")
	}
}

func TestInspectStopsRedirectLoops(t *testing.T) {
	var server *httptest.Server

	server = httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		http.Redirect(w, r, server.URL+"/loop", http.StatusFound)
	}))
	defer server.Close()

	// The redirect target must carry a public-looking host name, so rewrite 127.0.0.1 to example.org.
	server.Config.Handler = http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		http.Redirect(w, r, "http://example.org:"+hostPort(t, server)+"/loop", http.StatusFound)
	})

	service, _ := newService("127.0.0.1", nil)
	result, err := service.Inspect(context.Background(), "http://example.org:"+hostPort(t, server))
	if err != nil {
		t.Fatal(err)
	}

	if !result.TooManyRedirects || len(result.Hops) != maxRedirects+1 {
		t.Errorf("loop not cut: tooMany=%v hops=%d", result.TooManyRedirects, len(result.Hops))
	}
}

func TestInspectRefusesRedirectsToForbiddenTargets(t *testing.T) {
	for _, location := range []string{"http://127.0.0.1/admin", "file:///etc/passwd", "http://metadata.internal/"} {
		server := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
			http.Redirect(w, r, location, http.StatusFound)
		}))

		service, _ := newService("127.0.0.1", nil)
		result, err := service.Inspect(context.Background(), "http://example.org:"+hostPort(t, server))
		server.Close()

		if err != nil {
			t.Fatal(err)
		}
		if len(result.Hops) != 1 || result.Hops[0].Error != "blocked_redirect" {
			t.Errorf("%s: %+v", location, result.Hops)
		}
	}
}

func TestInspectReportsTLSAndTrust(t *testing.T) {
	server := httptest.NewTLSServer(http.HandlerFunc(func(w http.ResponseWriter, _ *http.Request) {}))
	defer server.Close()

	target := "https://example.com:" + hostPort(t, server)
	roots := x509.NewCertPool()
	roots.AddCert(server.Certificate())

	trusted, _ := newService("127.0.0.1", func(c *Config) { c.TLSRoots = roots })
	result, err := trusted.Inspect(context.Background(), target)
	if err != nil {
		t.Fatal(err)
	}

	info := result.Hops[0].TLS
	if info == nil || !info.Trusted || info.VerifyError != "" {
		t.Fatalf("expected a trusted certificate, got %+v (%s)", info, result.Hops[0].Error)
	}
	if info.Version == "" || info.SHA256 == "" || info.KeyType == "" || len(info.DNSNames) == 0 || info.ChainLength != 1 {
		t.Errorf("incomplete tls info: %+v", info)
	}
	if info.DaysLeft < 1 {
		t.Errorf("days left = %d", info.DaysLeft)
	}

	untrusted, _ := newService("127.0.0.1", func(c *Config) { c.TLSRoots = x509.NewCertPool() })
	result, err = untrusted.Inspect(context.Background(), target)
	if err != nil {
		t.Fatal(err)
	}

	if tlsInfo := result.Hops[0].TLS; tlsInfo == nil || tlsInfo.Trusted || tlsInfo.VerifyError == "" {
		t.Errorf("an unknown issuer must be reported as untrusted: %+v", tlsInfo)
	}

	expired, _ := newService("127.0.0.1", func(c *Config) {
		c.TLSRoots = roots
		c.Now = func() time.Time { return time.Now().AddDate(100, 0, 0) }
	})
	result, _ = expired.Inspect(context.Background(), target)

	if tlsInfo := result.Hops[0].TLS; tlsInfo == nil || tlsInfo.Trusted || tlsInfo.DaysLeft >= 0 {
		t.Errorf("an expired certificate must be reported: %+v", tlsInfo)
	}
}

func TestInspectTimesOut(t *testing.T) {
	server := httptest.NewServer(http.HandlerFunc(func(_ http.ResponseWriter, r *http.Request) { <-r.Context().Done() }))
	defer server.Close()

	service, _ := newService("127.0.0.1", func(c *Config) { c.Timeout = 300 * time.Millisecond })
	result, err := service.Inspect(context.Background(), "http://example.org:"+hostPort(t, server))
	if err != nil {
		t.Fatal(err)
	}

	if got := result.Hops[0].Error; got != "timeout" {
		t.Errorf("error = %q, want timeout", got)
	}
}
