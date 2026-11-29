package rdap

import (
	"context"
	"errors"
	"net/http"
	"net/http/httptest"
	"strings"
	"sync/atomic"
	"testing"
	"time"
)

const domainJSON = `{
  "ldhName": "EXAMPLE.COM",
  "status": ["client transfer prohibited"],
  "events": [
    {"eventAction": "registration", "eventDate": "1995-08-14T04:00:00Z"},
    {"eventAction": "expiration", "eventDate": "2027-08-13T04:00:00Z"},
    {"eventAction": "last changed", "eventDate": "2026-08-14T07:01:38Z"}
  ],
  "nameservers": [{"ldhName": "A.IANA-SERVERS.NET"}, {"ldhName": "B.IANA-SERVERS.NET"}],
  "secureDNS": {"delegationSigned": true},
  "entities": [
    {"roles": ["abuse"], "vcardArray": ["vcard", [["fn", {}, "text", "Abuse Desk"]]]},
    {"roles": ["reseller"], "entities": [{"roles": ["registrar"], "vcardArray": ["vcard", [["version", {}, "text", "4.0"], ["fn", {}, "text", "RESERVED-Internet Assigned Numbers Authority"]]]}]}
  ]
}`

func newServer(t *testing.T, bootstrapHits *atomic.Int32) (*httptest.Server, *Service) {
	t.Helper()

	mux := http.NewServeMux()
	var server *httptest.Server

	mux.HandleFunc("/dns.json", func(w http.ResponseWriter, _ *http.Request) {
		bootstrapHits.Add(1)
		_, _ = w.Write([]byte(`{"services": [[["com", "net"], ["http://insecure.invalid/", "` + server.URL + `/rdap"]], [["empty"], []]]}`))
	})
	mux.HandleFunc("/rdap/domain/example.com", func(w http.ResponseWriter, r *http.Request) {
		if r.Header.Get("Accept") != "application/rdap+json" {
			http.Error(w, "bad accept", http.StatusNotAcceptable)

			return
		}

		_, _ = w.Write([]byte(domainJSON))
	})
	mux.HandleFunc("/rdap/domain/missing.com", func(w http.ResponseWriter, _ *http.Request) { http.NotFound(w, nil) })
	mux.HandleFunc("/rdap/domain/broken.com", func(w http.ResponseWriter, _ *http.Request) { _, _ = w.Write([]byte("<html>")) })
	mux.HandleFunc("/rdap/domain/limited.com", func(w http.ResponseWriter, _ *http.Request) { w.WriteHeader(http.StatusTooManyRequests) })

	server = httptest.NewTLSServer(mux)
	t.Cleanup(server.Close)

	return server, NewService(Config{Client: server.Client(), BootstrapURL: server.URL + "/dns.json"})
}

func TestLookupParsesTheRegistrationData(t *testing.T) {
	var hits atomic.Int32
	_, service := newServer(t, &hits)

	result, err := service.Lookup(context.Background(), " Example.COM. ")
	if err != nil {
		t.Fatal(err)
	}

	if result.Domain != "example.com" || result.Registrar != "RESERVED-Internet Assigned Numbers Authority" {
		t.Errorf("unexpected identity: %+v", result)
	}
	if result.RegisteredAt != "1995-08-14T04:00:00Z" || result.ExpiresAt != "2027-08-13T04:00:00Z" || result.UpdatedAt != "2026-08-14T07:01:38Z" {
		t.Errorf("unexpected dates: %+v", result)
	}
	if strings.Join(result.Nameservers, ",") != "a.iana-servers.net,b.iana-servers.net" || len(result.Status) != 1 {
		t.Errorf("unexpected nameservers or status: %+v", result)
	}
	if result.DNSSEC == nil || !*result.DNSSEC || !strings.HasPrefix(result.Source, "127.0.0.1:") {
		t.Errorf("unexpected dnssec/source: %+v", result)
	}
}

func TestBootstrapIsCachedAndOnlyHTTPSServersAreUsed(t *testing.T) {
	var hits atomic.Int32
	_, service := newServer(t, &hits)

	for range 3 {
		if _, err := service.Lookup(context.Background(), "example.com"); err != nil {
			t.Fatal(err)
		}
	}

	if hits.Load() != 1 {
		t.Errorf("bootstrap fetched %d times, want 1", hits.Load())
	}

	service.cfg.Now = func() time.Time { return time.Now().Add(48 * time.Hour) }

	if _, err := service.Lookup(context.Background(), "example.com"); err != nil || hits.Load() != 2 {
		t.Errorf("stale bootstrap must be refreshed (hits=%d, err=%v)", hits.Load(), err)
	}
}

func TestLookupErrors(t *testing.T) {
	var hits atomic.Int32
	_, service := newServer(t, &hits)

	cases := map[string]error{
		"missing.com":        ErrNotFound,
		"broken.com":         ErrUpstream,
		"limited.com":        ErrUpstream,
		"example.org":        ErrUnsupportedTLD,
		"empty":              ErrInvalidDomain,
		"10.0.0.1":           ErrInvalidDomain,
		"nas.local":          ErrInvalidDomain,
		"_dmarc.example.com": ErrInvalidDomain,
		"a_b.example.com":    ErrInvalidDomain,
	}

	for domain, want := range cases {
		if _, err := service.Lookup(context.Background(), domain); !errors.Is(err, want) {
			t.Errorf("%s: got %v, want %v", domain, err, want)
		}
	}
}

func TestBootstrapFailureIsAnUpstreamError(t *testing.T) {
	server := httptest.NewTLSServer(http.HandlerFunc(func(w http.ResponseWriter, _ *http.Request) { http.Error(w, "down", http.StatusBadGateway) }))
	defer server.Close()

	service := NewService(Config{Client: server.Client(), BootstrapURL: server.URL})

	if _, err := service.Lookup(context.Background(), "example.com"); !errors.Is(err, ErrUpstream) {
		t.Errorf("got %v", err)
	}
}
