package tlscheck

import (
	"context"
	"crypto/tls"
	"crypto/x509"
	"net"
	"net/http"
	"net/http/httptest"
	"net/netip"
	"strconv"
	"strings"
	"testing"
	"time"
)

type fixedResolver struct{ addr netip.Addr }

func (r fixedResolver) LookupNetIP(context.Context, string, string) ([]netip.Addr, error) {
	return []netip.Addr{r.addr}, nil
}

func allowLoopback(addr netip.Addr) bool { return addr.IsLoopback() }

// newService trusts the httptest certificate and reaches the loopback server under the name example.com,
// which that certificate covers.
func newService(t *testing.T, srv *httptest.Server, now time.Time) (*Service, int) {
	t.Helper()

	roots := x509.NewCertPool()
	roots.AddCert(srv.Certificate())

	_, portText, err := net.SplitHostPort(srv.Listener.Addr().String())
	if err != nil {
		t.Fatal(err)
	}

	port, _ := strconv.Atoi(portText)

	return NewService(Config{
		Resolver: fixedResolver{addr: netip.MustParseAddr("127.0.0.1")},
		Allow:    allowLoopback,
		Roots:    roots,
		AnyPort:  true,
		Timeout:  5 * time.Second,
		Now:      func() time.Time { return now },
	}), port
}

func newServer(t *testing.T, mutate func(*httptest.Server)) *httptest.Server {
	t.Helper()

	srv := httptest.NewUnstartedServer(http.HandlerFunc(func(http.ResponseWriter, *http.Request) {}))
	if mutate != nil {
		mutate(srv)
	}

	srv.StartTLS()
	t.Cleanup(srv.Close)

	return srv
}

func TestCheckReportsSessionChainTrustAndProtocols(t *testing.T) {
	srv := newServer(t, func(s *httptest.Server) {
		s.EnableHTTP2 = true
	})
	svc, port := newService(t, srv, time.Now())

	result, err := svc.Check(context.Background(), "Example.com", port)
	if err != nil {
		t.Fatal(err)
	}

	if result.Error != "" || result.Session == nil || result.Trust == nil {
		t.Fatalf("unexpected result: %+v", result)
	}

	if result.Session.Version != "TLS 1.3" || result.Session.ALPN != "h2" {
		t.Errorf("session = %+v", result.Session)
	}

	if !result.Trust.Trusted || !result.Trust.HostnameMatches || result.Trust.VerifyError != "" {
		t.Errorf("trust = %+v", result.Trust)
	}

	if len(result.Chain) != 1 || !strings.HasPrefix(result.Chain[0].PEM, "-----BEGIN CERTIFICATE-----") || len(result.Chain[0].SHA256) != 64 {
		t.Errorf("chain = %+v", result.Chain)
	}

	supported := map[string]bool{}
	for _, protocol := range result.Protocols {
		supported[protocol.Name] = protocol.Supported
	}

	if supported["TLS 1.0"] || supported["TLS 1.1"] || !supported["TLS 1.2"] || !supported["TLS 1.3"] {
		t.Errorf("protocols = %+v", result.Protocols)
	}
}

func TestCheckDetectsLegacyOnlyAndTLS12OnlyServers(t *testing.T) {
	srv := newServer(t, func(s *httptest.Server) {
		s.TLS = &tls.Config{MaxVersion: tls.VersionTLS12}
	})
	svc, port := newService(t, srv, time.Now())

	result, err := svc.Check(context.Background(), "example.com", port)
	if err != nil {
		t.Fatal(err)
	}

	if result.Session == nil || result.Session.Version != "TLS 1.2" {
		t.Fatalf("session = %+v", result.Session)
	}

	for _, protocol := range result.Protocols {
		if protocol.Name == "TLS 1.3" && protocol.Supported {
			t.Error("TLS 1.3 must not be reported as supported")
		}
	}
}

func TestCheckReportsUntrustedAndMismatchedCertificates(t *testing.T) {
	srv := newServer(t, nil)
	svc, port := newService(t, srv, time.Now())

	svc.cfg.Roots = x509.NewCertPool()

	untrusted, _ := svc.Check(context.Background(), "example.com", port)
	if untrusted.Trust == nil || untrusted.Trust.Trusted || untrusted.Trust.VerifyError != "unknown_authority" {
		t.Errorf("untrusted = %+v", untrusted.Trust)
	}

	svc, port = newService(t, srv, time.Now())

	mismatch, _ := svc.Check(context.Background(), "other.example.org", port)
	if mismatch.Trust == nil || mismatch.Trust.Trusted || mismatch.Trust.HostnameMatches || mismatch.Trust.VerifyError != "hostname_mismatch" {
		t.Errorf("mismatch = %+v", mismatch.Trust)
	}
}

func TestCheckReportsExpiry(t *testing.T) {
	srv := newServer(t, nil)
	svc, port := newService(t, srv, time.Now().AddDate(100, 0, 0))

	result, _ := svc.Check(context.Background(), "example.com", port)
	if result.Trust == nil || result.Trust.VerifyError != "expired" {
		t.Errorf("trust = %+v", result.Trust)
	}

	if len(result.Chain) == 0 || result.Chain[0].DaysLeft >= 0 {
		t.Errorf("days left should be negative: %+v", result.Chain)
	}
}

func TestCheckRejectsInvalidTargets(t *testing.T) {
	svc := NewService(Config{})

	for _, tc := range []struct {
		host string
		port int
	}{
		{"", 443},
		{"localhost", 443},
		{"127.0.0.1", 443},
		{"10.0.0.1", 443},
		{"intranet.local", 443},
		{"my_host.example.org", 443},
		{"example.org", 22},
		{"example.org", 25},
		{"example.org", 6379},
		{"example.org", 70000},
		{"example.org:443", 443},
		{"user@example.org", 443},
		{strings.Repeat("a", 64) + ".example.org", 443},
	} {
		if _, err := svc.Check(context.Background(), tc.host, tc.port); err != ErrInvalidTarget {
			t.Errorf("%q:%d should be rejected, got %v", tc.host, tc.port, err)
		}
	}
}

func TestCheckNeverConnectsToPrivateAddresses(t *testing.T) {
	srv := newServer(t, nil)
	_, portText, _ := net.SplitHostPort(srv.Listener.Addr().String())
	port, _ := strconv.Atoi(portText)

	// Production address policy: the name resolves to loopback, so the dial must be refused.
	svc := NewService(Config{Resolver: fixedResolver{addr: netip.MustParseAddr("127.0.0.1")}, AnyPort: true, Timeout: 3 * time.Second})

	result, err := svc.Check(context.Background(), "example.com", port)
	if err != nil {
		t.Fatal(err)
	}

	if result.Error != "blocked_address" || result.Session != nil || len(result.Chain) != 0 || len(result.Protocols) != 0 {
		t.Errorf("result = %+v", result)
	}
}

func TestCheckClassifiesFailures(t *testing.T) {
	// Something that accepts the connection but does not speak TLS.
	listener, err := net.Listen("tcp", "127.0.0.1:0")
	if err != nil {
		t.Fatal(err)
	}
	defer listener.Close()

	go func() {
		for {
			conn, err := listener.Accept()
			if err != nil {
				return
			}

			_, _ = conn.Write([]byte("HTTP/1.1 400 Bad Request\r\n\r\n"))
			_ = conn.Close()
		}
	}()

	_, portText, _ := net.SplitHostPort(listener.Addr().String())
	port, _ := strconv.Atoi(portText)
	svc := NewService(Config{Resolver: fixedResolver{addr: netip.MustParseAddr("127.0.0.1")}, Allow: allowLoopback, AnyPort: true, Timeout: 3 * time.Second})

	result, _ := svc.Check(context.Background(), "example.com", port)
	if result.Error != "tls_failed" {
		t.Errorf("error = %q, want tls_failed", result.Error)
	}
}
