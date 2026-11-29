package dns

import (
	"context"
	"errors"
	"net"
	"net/netip"
	"strings"
	"testing"
	"time"
)

type fakeResolver struct {
	delay time.Duration
	err   error
}

func (f fakeResolver) wait(ctx context.Context) error {
	if f.delay == 0 {
		return f.err
	}
	select {
	case <-time.After(f.delay):
		return f.err
	case <-ctx.Done():
		return ctx.Err()
	}
}

func (f fakeResolver) LookupNetIP(ctx context.Context, network, _ string) ([]netip.Addr, error) {
	if err := f.wait(ctx); err != nil {
		return nil, err
	}
	if network == "ip6" {
		return []netip.Addr{netip.MustParseAddr("2606:2800:21f:cb07:6820:80da:af6b:8b2c")}, nil
	}

	return []netip.Addr{netip.MustParseAddr("::ffff:93.184.215.14")}, nil
}

func (f fakeResolver) LookupCNAME(ctx context.Context, host string) (string, error) {
	return host + ".", f.wait(ctx)
}

func (f fakeResolver) LookupMX(ctx context.Context, _ string) ([]*net.MX, error) {
	return []*net.MX{{Host: "mail.example.com.", Pref: 10}}, f.wait(ctx)
}

func (f fakeResolver) LookupNS(ctx context.Context, _ string) ([]*net.NS, error) {
	return []*net.NS{{Host: "ns1.example.com."}}, f.wait(ctx)
}

func (f fakeResolver) LookupTXT(ctx context.Context, _ string) ([]string, error) {
	return []string{"v=spf1 -all"}, f.wait(ctx)
}

func newService(resolver Resolver, timeout time.Duration) *Service {
	return NewService(resolver, "1.1.1.1:53", timeout, 4)
}

func TestLookupResolvesInCanonicalOrder(t *testing.T) {
	result, err := newService(fakeResolver{}, time.Second).Lookup(context.Background(), "example.com", []RecordType{TypeTXT, TypeMX, TypeA, TypeCNAME, TypeAAAA, TypeNS})
	if err != nil {
		t.Fatalf("unexpected error: %v", err)
	}

	var got []string
	for _, r := range result.Results {
		got = append(got, string(r.Type)+"="+string(r.Status))
	}

	want := "A=ok AAAA=ok CNAME=no_records MX=ok NS=ok TXT=ok"
	if strings.Join(got, " ") != want {
		t.Fatalf("got %v, want %s", got, want)
	}
	if result.Results[0].Records[0].Value != "93.184.215.14" {
		t.Fatalf("IPv4-mapped address must be unmapped, got %s", result.Results[0].Records[0].Value)
	}
	if mx := result.Results[3].Records[0]; mx.Priority == nil || *mx.Priority != 10 {
		t.Fatalf("MX priority missing: %+v", mx)
	}
	if result.Resolver != "1.1.1.1:53" {
		t.Fatalf("unexpected resolver %q", result.Resolver)
	}
}

func TestLookupClassifiesErrors(t *testing.T) {
	cases := map[string]struct {
		err  error
		want Status
	}{
		"not found": {&net.DNSError{Err: "no such host", IsNotFound: true}, StatusNotFound},
		"timeout":   {&net.DNSError{Err: "i/o timeout", IsTimeout: true}, StatusTimeout},
		"failed":    {errors.New("connection refused"), StatusFailed},
	}

	for name, tc := range cases {
		t.Run(name, func(t *testing.T) {
			result, err := newService(fakeResolver{err: tc.err}, time.Second).Lookup(context.Background(), "example.com", []RecordType{TypeMX})
			if err != nil {
				t.Fatalf("unexpected error: %v", err)
			}
			if got := result.Results[0]; got.Status != tc.want || len(got.Records) != 0 {
				t.Fatalf("got %+v, want status %s without records", got, tc.want)
			}
		})
	}
}

func TestLookupHonoursTimeout(t *testing.T) {
	startedAt := time.Now()
	result, err := newService(fakeResolver{delay: time.Second}, 50*time.Millisecond).Lookup(context.Background(), "example.com", []RecordType{TypeA, TypeNS})
	if err != nil {
		t.Fatalf("unexpected error: %v", err)
	}
	if elapsed := time.Since(startedAt); elapsed > 500*time.Millisecond {
		t.Fatalf("lookup took %s, expected the timeout to cut it short", elapsed)
	}
	for _, r := range result.Results {
		if r.Status != StatusTimeout {
			t.Fatalf("expected timeout, got %+v", r)
		}
	}
}

func TestLookupRejectsInvalidInput(t *testing.T) {
	service := newService(fakeResolver{}, time.Second)

	if _, err := service.Lookup(context.Background(), "redis", []RecordType{TypeA}); !errors.Is(err, ErrInvalidHostname) {
		t.Fatalf("expected ErrInvalidHostname, got %v", err)
	}

	for name, types := range map[string][]RecordType{
		"empty":     {},
		"duplicate": {TypeA, TypeA},
		"unknown":   {"PTR"},
	} {
		t.Run(name, func(t *testing.T) {
			if _, err := service.Lookup(context.Background(), "example.com", types); !errors.Is(err, ErrInvalidTypes) {
				t.Fatalf("expected ErrInvalidTypes, got %v", err)
			}
		})
	}
}

func TestValidHostname(t *testing.T) {
	valid := []string{"example.com", "sub.domain.example.org", "a-b.co", "xn--bcher-kva.de", "xn--p1ai.xn--p1ai",
		"_dmarc.example.org", "google._domainkey.example.org"}
	invalid := []string{
		"redis", "localhost", "nas.local", "api.internal", "1.0.0.127.in-addr.arpa", "192.168.0.1", "::1",
		"-bad.com", "bad-.com", "bad..com", "my_host.com", "host_.example.org", "__dmarc.example.org", "_.example.org", "example._com", "Example.com", strings.Repeat("a", 64) + ".com",
		strings.Repeat("a.", 127) + "com", "https://example.com", "example.com:443", "example.123",
	}

	for _, hostname := range valid {
		if !ValidHostname(hostname) {
			t.Errorf("%q should be valid", hostname)
		}
	}
	for _, hostname := range invalid {
		if ValidHostname(hostname) {
			t.Errorf("%q should be invalid", hostname)
		}
	}
}
