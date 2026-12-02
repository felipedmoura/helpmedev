package sitefiles

import (
	"context"
	"crypto/tls"
	"net"
	"net/http"
	"net/http/httptest"
	"net/netip"
	"strings"
	"testing"
	"time"
)

type fixedResolver struct{ addr netip.Addr }

func (r fixedResolver) LookupNetIP(context.Context, string, string) ([]netip.Addr, error) {
	return []netip.Addr{r.addr}, nil
}

func allowLoopback(addr netip.Addr) bool { return addr.IsLoopback() }

// newService reaches an httptest server on loopback under the name example.com. The test server's certificate is
// trusted through a client override, the only thing the override changes.
func newService(srv *httptest.Server) *Service {
	return NewService(Config{
		Resolver: fixedResolver{addr: netip.MustParseAddr("127.0.0.1")},
		Allow:    allowLoopback,
		AnyPort:  true,
		Timeout:  5 * time.Second,
		Client: func(dial func(context.Context, string, string) (net.Conn, error)) *http.Client {
			return &http.Client{Transport: &http.Transport{
				DialContext:     dial,
				TLSClientConfig: &tls.Config{RootCAs: srv.Client().Transport.(*http.Transport).TLSClientConfig.RootCAs},
			}}
		},
	})
}

func serve(t *testing.T, routes map[string]func(http.ResponseWriter, *http.Request)) *httptest.Server {
	t.Helper()

	mux := http.NewServeMux()

	for path, handler := range routes {
		mux.HandleFunc(path, handler)
	}

	srv := httptest.NewTLSServer(mux)
	t.Cleanup(srv.Close)

	return srv
}

func text(contentType, body string) func(http.ResponseWriter, *http.Request) {
	return func(w http.ResponseWriter, _ *http.Request) {
		w.Header().Set("Content-Type", contentType)
		_, _ = w.Write([]byte(body))
	}
}

func find(result Result, name string) File {
	for _, file := range result.Files {
		if file.Name == name {
			return file
		}
	}

	return File{}
}

func hostPort(srv *httptest.Server) string {
	return "example.com:" + srv.Listener.Addr().String()[strings.LastIndex(srv.Listener.Addr().String(), ":")+1:]
}

func TestReadReturnsTextFilesAndStatuses(t *testing.T) {
	srv := serve(t, map[string]func(http.ResponseWriter, *http.Request){
		"/":                         text("text/html; charset=utf-8", "<html><head><title>Hi</title></head></html>"),
		"/robots.txt":               text("text/plain", "User-agent: *\nDisallow: /admin\n"),
		"/sitemap.xml":              text("application/xml", "<urlset></urlset>"),
		"/.well-known/security.txt": text("text/plain", "Contact: mailto:sec@example.com\n"),
		"/llms.txt":                 http.NotFound,
	})

	result, err := newService(srv).Read(context.Background(), "https://"+hostPort(srv)+"/some/deep/path?x=1")
	if err != nil {
		t.Fatal(err)
	}

	if !strings.HasPrefix(result.Origin, "https://example.com:") || strings.Contains(result.Origin, "/some") {
		t.Errorf("origin = %q", result.Origin)
	}

	if len(result.Files) != 5 {
		t.Fatalf("files = %d", len(result.Files))
	}

	if home := find(result, "home"); home.Status != 200 || home.ContentType != "text/html" || !strings.Contains(home.Body, "<title>Hi</title>") {
		t.Errorf("home = %+v", home)
	}

	if robots := find(result, "robots"); robots.Body != "User-agent: *\nDisallow: /admin\n" || robots.Bytes != len(robots.Body) {
		t.Errorf("robots = %+v", robots)
	}

	if llms := find(result, "llms"); llms.Status != 404 || llms.Body != "" || llms.Error != "" {
		t.Errorf("llms = %+v", llms)
	}
}

func TestReadBoundsAndFiltersBodies(t *testing.T) {
	huge := strings.Repeat("a", maxFile+500)
	srv := serve(t, map[string]func(http.ResponseWriter, *http.Request){
		"/robots.txt":               text("text/plain", huge),
		"/sitemap.xml":              text("application/pdf", "%PDF-1.4"),
		"/.well-known/security.txt": text("text/plain", "ok\x00\xff\xfe end"),
	})

	result, _ := newService(srv).Read(context.Background(), "https://"+hostPort(srv))

	robots := find(result, "robots")
	if !robots.Truncated || robots.Bytes != maxFile || len(robots.Body) != maxFile {
		t.Errorf("robots truncated=%v bytes=%d", robots.Truncated, robots.Bytes)
	}

	if sitemap := find(result, "sitemap"); sitemap.Body != "" || sitemap.Error != "unsupported_content" {
		t.Errorf("sitemap = %+v", sitemap)
	}

	security := find(result, "security")
	if strings.ContainsRune(security.Body, 0) || !strings.Contains(security.Body, "end") || !strings.Contains(security.Body, "�") {
		t.Errorf("security body not sanitized: %q", security.Body)
	}
}

func TestReadFollowsSafeRedirectsAndBlocksUnsafeOnes(t *testing.T) {
	srv := serve(t, map[string]func(http.ResponseWriter, *http.Request){
		"/robots.txt": func(w http.ResponseWriter, r *http.Request) {
			http.Redirect(w, r, "/real-robots.txt", http.StatusFound)
		},
		"/real-robots.txt": text("text/plain", "User-agent: *\n"),
		"/sitemap.xml": func(w http.ResponseWriter, r *http.Request) {
			http.Redirect(w, r, "http://127.0.0.1:6379/", http.StatusFound)
		},
		"/llms.txt": func(w http.ResponseWriter, r *http.Request) {
			http.Redirect(w, r, "https://user:pass@example.com/", http.StatusFound)
		},
		"/.well-known/security.txt": func(w http.ResponseWriter, r *http.Request) {
			http.Redirect(w, r, "/.well-known/security.txt", http.StatusFound)
		},
	})

	result, _ := newService(srv).Read(context.Background(), "https://"+hostPort(srv))

	if robots := find(result, "robots"); robots.Body != "User-agent: *\n" || !strings.HasSuffix(robots.FinalURL, "/real-robots.txt") {
		t.Errorf("robots = %+v", robots)
	}

	for name, want := range map[string]string{"sitemap": "blocked_redirect", "llms": "blocked_redirect", "security": "too_many_redirects"} {
		if got := find(result, name); got.Error != want || got.Body != "" {
			t.Errorf("%s = %+v, want error %s", name, got, want)
		}
	}
}

func TestReadRejectsUnsafeAddresses(t *testing.T) {
	svc := NewService(Config{})

	for _, raw := range []string{
		"", "localhost", "http://127.0.0.1/", "http://10.0.0.1", "https://[::1]/", "http://169.254.169.254/latest/meta-data",
		"ftp://example.org", "https://user:pw@example.org", "https://example.org:22", "https://intranet.local", "file:///etc/passwd",
		"https://" + strings.Repeat("a", 64) + ".example.org",
	} {
		if _, err := svc.Read(context.Background(), raw); err != ErrInvalidURL {
			t.Errorf("%q should be rejected, got %v", raw, err)
		}
	}
}

func TestReadNeverConnectsToPrivateAddresses(t *testing.T) {
	srv := serve(t, map[string]func(http.ResponseWriter, *http.Request){"/": text("text/plain", "secret")})

	// Production address policy: example.com resolves to loopback here, so no connection may be made.
	svc := NewService(Config{Resolver: fixedResolver{addr: netip.MustParseAddr("127.0.0.1")}, AnyPort: true, Timeout: 3 * time.Second})

	result, err := svc.Read(context.Background(), "https://"+hostPort(srv))
	if err != nil {
		t.Fatal(err)
	}

	for _, file := range result.Files {
		if file.Error != "blocked_address" || file.Body != "" || file.Status != 0 {
			t.Errorf("%s = %+v", file.Name, file)
		}
	}
}
