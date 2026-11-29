// Package dns resolves public DNS records against a fixed upstream resolver.
package dns

import (
	"context"
	"errors"
	"fmt"
	"net"
	"net/netip"
	"slices"
	"strings"
	"sync"
	"time"

	"go.opentelemetry.io/otel"
	"go.opentelemetry.io/otel/attribute"
	"go.opentelemetry.io/otel/codes"

	"helpmedev/netkit/internal/netguard"
)

// RecordType is a supported DNS record type.
type RecordType string

const (
	TypeA     RecordType = "A"
	TypeAAAA  RecordType = "AAAA"
	TypeCNAME RecordType = "CNAME"
	TypeMX    RecordType = "MX"
	TypeNS    RecordType = "NS"
	TypeTXT   RecordType = "TXT"
)

// SupportedTypes lists every resolvable type in canonical order.
var SupportedTypes = []RecordType{TypeA, TypeAAAA, TypeCNAME, TypeMX, TypeNS, TypeTXT}

// Status is the outcome for one record type.
type Status string

const (
	StatusOK        Status = "ok"
	StatusNoRecords Status = "no_records"
	StatusNotFound  Status = "not_found"
	StatusTimeout   Status = "timeout"
	StatusFailed    Status = "failed"
)

// Record is one answer. Priority is only set for MX records.
type Record struct {
	Value    string `json:"value"`
	Priority *int   `json:"priority,omitempty"`
}

// TypeResult is the outcome of resolving one record type.
type TypeResult struct {
	Type    RecordType `json:"type"`
	Status  Status     `json:"status"`
	Records []Record   `json:"records"`
}

// Result is the full lookup response.
type Result struct {
	Hostname   string       `json:"hostname"`
	Resolver   string       `json:"resolver"`
	DurationMs int64        `json:"duration_ms"`
	Results    []TypeResult `json:"results"`
}

// Resolver is the subset of *net.Resolver used by the service.
type Resolver interface {
	LookupNetIP(ctx context.Context, network, host string) ([]netip.Addr, error)
	LookupCNAME(ctx context.Context, host string) (string, error)
	LookupMX(ctx context.Context, name string) ([]*net.MX, error)
	LookupNS(ctx context.Context, name string) ([]*net.NS, error)
	LookupTXT(ctx context.Context, name string) ([]string, error)
	LookupAddr(ctx context.Context, addr string) ([]string, error)
}

// ErrInvalidHostname is returned for hostnames that are not public FQDNs.
var ErrInvalidHostname = errors.New("hostname is not a valid public domain name")

// ErrInvalidTypes is returned for empty, duplicated or unsupported type lists.
var ErrInvalidTypes = errors.New("types must be a non-empty list of unique supported record types")

// Service resolves records concurrently, bounded by a global in-flight limit.
type Service struct {
	resolver Resolver
	upstream string
	timeout  time.Duration
	slots    chan struct{}
}

// NewService builds a service. maxInFlight bounds concurrent upstream queries.
func NewService(resolver Resolver, upstream string, timeout time.Duration, maxInFlight int) *Service {
	return &Service{resolver: resolver, upstream: upstream, timeout: timeout, slots: make(chan struct{}, maxInFlight)}
}

// NewUpstreamResolver returns a resolver that always queries upstream (host:port)
// instead of the container's resolver, so internal Docker names never resolve.
func NewUpstreamResolver(upstream string, timeout time.Duration) *net.Resolver {
	dialer := net.Dialer{Timeout: timeout}

	return &net.Resolver{
		PreferGo: true,
		Dial: func(ctx context.Context, network, _ string) (net.Conn, error) {
			return dialer.DialContext(ctx, network, upstream)
		},
	}
}

// Lookup resolves every requested type in parallel, preserving canonical order.
func (s *Service) Lookup(ctx context.Context, hostname string, types []RecordType) (Result, error) {
	if !ValidHostname(hostname) {
		return Result{}, ErrInvalidHostname
	}

	ordered, err := canonicalTypes(types)
	if err != nil {
		return Result{}, err
	}

	ctx, cancel := context.WithTimeout(ctx, s.timeout)
	defer cancel()

	startedAt := time.Now()
	results := make([]TypeResult, len(ordered))

	var wg sync.WaitGroup
	for i, recordType := range ordered {
		wg.Go(func() {
			results[i] = s.resolve(ctx, hostname, recordType)
		})
	}
	wg.Wait()

	return Result{
		Hostname:   hostname,
		Resolver:   s.upstream,
		DurationMs: time.Since(startedAt).Milliseconds(),
		Results:    results,
	}, nil
}

func (s *Service) resolve(ctx context.Context, hostname string, recordType RecordType) TypeResult {
	// The queried hostname is user data and is deliberately not recorded.
	ctx, span := otel.Tracer("helpmedev/netkit/dns").Start(ctx, "dns.resolve "+string(recordType))
	defer span.End()

	result := s.resolveType(ctx, hostname, recordType)
	span.SetAttributes(
		attribute.String("dns.record_type", string(result.Type)),
		attribute.String("dns.status", string(result.Status)),
		attribute.Int("dns.records", len(result.Records)),
	)
	if result.Status == StatusFailed || result.Status == StatusTimeout {
		span.SetStatus(codes.Error, string(result.Status))
	}

	return result
}

func (s *Service) resolveType(ctx context.Context, hostname string, recordType RecordType) TypeResult {
	select {
	case s.slots <- struct{}{}:
		defer func() { <-s.slots }()
	case <-ctx.Done():
		return TypeResult{Type: recordType, Status: StatusTimeout, Records: []Record{}}
	}

	records, err := s.query(ctx, hostname, recordType)

	return TypeResult{Type: recordType, Status: classify(records, err), Records: nonNil(records, err)}
}

func (s *Service) query(ctx context.Context, hostname string, recordType RecordType) ([]Record, error) {
	switch recordType {
	case TypeA, TypeAAAA:
		network := map[RecordType]string{TypeA: "ip4", TypeAAAA: "ip6"}[recordType]
		addrs, err := s.resolver.LookupNetIP(ctx, network, hostname)

		return mapSlice(addrs, func(addr netip.Addr) Record { return Record{Value: addr.Unmap().String()} }), err
	case TypeCNAME:
		cname, err := s.resolver.LookupCNAME(ctx, hostname)
		// Without a CNAME the resolver returns the queried name itself.
		if err != nil || strings.TrimSuffix(cname, ".") == hostname {
			return nil, err
		}

		return []Record{{Value: cname}}, nil
	case TypeMX:
		mxs, err := s.resolver.LookupMX(ctx, hostname)

		return mapSlice(mxs, func(mx *net.MX) Record {
			priority := int(mx.Pref)

			return Record{Value: mx.Host, Priority: &priority}
		}), err
	case TypeNS:
		nss, err := s.resolver.LookupNS(ctx, hostname)

		return mapSlice(nss, func(ns *net.NS) Record { return Record{Value: ns.Host} }), err
	case TypeTXT:
		txts, err := s.resolver.LookupTXT(ctx, hostname)

		return mapSlice(txts, func(txt string) Record { return Record{Value: txt} }), err
	}

	return nil, fmt.Errorf("unsupported record type %q", recordType)
}

func classify(records []Record, err error) Status {
	var dnsErr *net.DNSError

	switch {
	case err == nil && len(records) > 0:
		return StatusOK
	case err == nil:
		return StatusNoRecords
	case errors.As(err, &dnsErr) && dnsErr.IsNotFound:
		return StatusNotFound
	case errors.Is(err, context.DeadlineExceeded) || (errors.As(err, &dnsErr) && dnsErr.IsTimeout):
		return StatusTimeout
	default:
		return StatusFailed
	}
}

func canonicalTypes(types []RecordType) ([]RecordType, error) {
	if len(types) == 0 || len(types) > len(SupportedTypes) {
		return nil, ErrInvalidTypes
	}

	seen := make(map[RecordType]bool, len(types))
	for _, recordType := range types {
		if seen[recordType] || !slices.Contains(SupportedTypes, recordType) {
			return nil, ErrInvalidTypes
		}
		seen[recordType] = true
	}

	return slices.DeleteFunc(slices.Clone(SupportedTypes), func(t RecordType) bool { return !seen[t] }), nil
}

func nonNil(records []Record, err error) []Record {
	if err != nil || records == nil {
		return []Record{}
	}

	return records
}

func mapSlice[T any](items []T, fn func(T) Record) []Record {
	records := make([]Record, 0, len(items))
	for _, item := range items {
		records = append(records, fn(item))
	}

	return records
}

// ErrInvalidIP is returned for addresses that are not globally routable (private, loopback, link-local…).
var ErrInvalidIP = errors.New("address must be a public IPv4 or IPv6 address")

// PTRName is one reverse-DNS answer. Confirmed is true when the name resolves back to the same address
// (forward-confirmed reverse DNS), the check mail servers rely on.
type PTRName struct {
	Name      string `json:"name"`
	Confirmed bool   `json:"confirmed"`
}

// ReverseResult is the response of a reverse lookup.
type ReverseResult struct {
	IP         string    `json:"ip"`
	Status     Status    `json:"status"`
	Names      []PTRName `json:"names"`
	DurationMs int64     `json:"duration_ms"`
}

const maxPTRNames = 5

// Reverse looks up the PTR record(s) of a public address and confirms each name resolves back to it.
func (s *Service) Reverse(ctx context.Context, ip string) (ReverseResult, error) {
	addr, err := netip.ParseAddr(strings.TrimSpace(ip))
	if err != nil || !netguard.IsPublic(addr) {
		return ReverseResult{}, ErrInvalidIP
	}

	addr = addr.Unmap()
	started := time.Now()
	ctx, cancel := context.WithTimeout(ctx, s.timeout)
	defer cancel()

	ctx, span := otel.Tracer("helpmedev/netkit/dns").Start(ctx, "dns.reverse")
	defer span.End()

	select {
	case s.slots <- struct{}{}:
		defer func() { <-s.slots }()
	case <-ctx.Done():
		return ReverseResult{IP: addr.String(), Status: StatusTimeout, Names: []PTRName{}, DurationMs: time.Since(started).Milliseconds()}, nil
	}

	names, err := s.resolver.LookupAddr(ctx, addr.String())
	result := ReverseResult{IP: addr.String(), Names: []PTRName{}}

	for _, name := range names {
		if len(result.Names) == maxPTRNames {
			break
		}

		name = strings.TrimSuffix(strings.ToLower(name), ".")
		result.Names = append(result.Names, PTRName{Name: name, Confirmed: s.resolvesTo(ctx, name, addr)})
	}

	if err != nil && len(result.Names) > 0 {
		err = nil // A partial answer is still an answer.
	}

	result.Status = classify(mapSlice(result.Names, func(n PTRName) Record { return Record{Value: n.Name} }), err)
	result.DurationMs = time.Since(started).Milliseconds()
	span.SetAttributes(attribute.String("dns.status", string(result.Status)), attribute.Int("dns.records", len(result.Names)))

	return result, nil
}

func (s *Service) resolvesTo(ctx context.Context, name string, want netip.Addr) bool {
	addrs, err := s.resolver.LookupNetIP(ctx, "ip", name)
	if err != nil {
		return false
	}

	for _, addr := range addrs {
		if addr.Unmap() == want {
			return true
		}
	}

	return false
}
