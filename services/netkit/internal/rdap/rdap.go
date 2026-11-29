// Package rdap looks up domain registration data (RFC 9083) through the registry's RDAP server, found with the
// IANA bootstrap file (RFC 9224). The domain is sent to a third party (the registry), which the tool says openly.
package rdap

import (
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"net/http"
	"net/url"
	"strings"
	"sync"
	"time"

	"helpmedev/netkit/internal/dns"
)

const (
	// DefaultBootstrapURL is IANA's DNS bootstrap registry.
	DefaultBootstrapURL = "https://data.iana.org/rdap/dns.json"
	maxBody             = 1 << 20
	bootstrapTTL        = 24 * time.Hour
)

var (
	ErrInvalidDomain  = errors.New("domain must be a public domain name")
	ErrUnsupportedTLD = errors.New("this top-level domain has no RDAP service")
	ErrNotFound       = errors.New("the registry has no record of this domain")
	ErrUpstream       = errors.New("the registry did not answer correctly")
)

// Config configures the service. Client must dial only public addresses in production.
type Config struct {
	Client       *http.Client
	BootstrapURL string
	Now          func() time.Time
}

// Service performs lookups and keeps the bootstrap file in memory.
type Service struct {
	cfg Config

	mu        sync.Mutex
	servers   map[string][]string
	fetchedAt time.Time
}

func NewService(cfg Config) *Service {
	if cfg.Client == nil {
		cfg.Client = &http.Client{Timeout: 8 * time.Second}
	}
	if cfg.BootstrapURL == "" {
		cfg.BootstrapURL = DefaultBootstrapURL
	}
	if cfg.Now == nil {
		cfg.Now = time.Now
	}

	return &Service{cfg: cfg}
}

// Result is the JSON contract of a lookup.
type Result struct {
	Domain       string   `json:"domain"`
	Registrar    string   `json:"registrar,omitempty"`
	Status       []string `json:"status"`
	RegisteredAt string   `json:"registered_at,omitempty"`
	ExpiresAt    string   `json:"expires_at,omitempty"`
	UpdatedAt    string   `json:"updated_at,omitempty"`
	Nameservers  []string `json:"nameservers"`
	// DNSSEC is nil when the registry does not say.
	DNSSEC *bool  `json:"dnssec"`
	Source string `json:"source"`
}

type rdapDomain struct {
	LDHName string   `json:"ldhName"`
	Status  []string `json:"status"`
	Events  []struct {
		Action string `json:"eventAction"`
		Date   string `json:"eventDate"`
	} `json:"events"`
	Nameservers []struct {
		LDHName string `json:"ldhName"`
	} `json:"nameservers"`
	SecureDNS *struct {
		DelegationSigned *bool `json:"delegationSigned"`
	} `json:"secureDNS"`
	Entities []rdapEntity `json:"entities"`
}

type rdapEntity struct {
	Roles      []string          `json:"roles"`
	VCardArray []json.RawMessage `json:"vcardArray"`
	Entities   []rdapEntity      `json:"entities"`
}

// Lookup returns the registration data of domain.
func (s *Service) Lookup(ctx context.Context, domain string) (Result, error) {
	domain = strings.TrimSuffix(strings.ToLower(strings.TrimSpace(domain)), ".")

	if !dns.ValidHostname(domain) || strings.ContainsRune(domain, '_') {
		return Result{}, ErrInvalidDomain
	}

	servers, err := s.serversFor(ctx, domain[strings.LastIndexByte(domain, '.')+1:])
	if err != nil {
		return Result{}, err
	}

	var lastErr error = ErrUpstream

	for _, base := range servers {
		result, err := s.query(ctx, base, domain)
		if err == nil || errors.Is(err, ErrNotFound) {
			return result, err
		}

		lastErr = err
	}

	return Result{}, lastErr
}

func (s *Service) serversFor(ctx context.Context, tld string) ([]string, error) {
	s.mu.Lock()
	defer s.mu.Unlock()

	if s.servers == nil || s.cfg.Now().Sub(s.fetchedAt) > bootstrapTTL {
		servers, err := s.fetchBootstrap(ctx)
		if err != nil {
			return nil, err
		}

		s.servers, s.fetchedAt = servers, s.cfg.Now()
	}

	found := s.servers[tld]
	if len(found) == 0 {
		return nil, ErrUnsupportedTLD
	}

	return found, nil
}

func (s *Service) fetchBootstrap(ctx context.Context) (map[string][]string, error) {
	body, err := s.get(ctx, s.cfg.BootstrapURL, "application/json")
	if err != nil {
		return nil, ErrUpstream
	}

	var file struct {
		Services [][][]string `json:"services"`
	}

	if err := json.Unmarshal(body, &file); err != nil {
		return nil, ErrUpstream
	}

	servers := make(map[string][]string)

	for _, entry := range file.Services {
		if len(entry) != 2 {
			continue
		}

		var https []string

		for _, base := range entry[1] {
			if strings.HasPrefix(base, "https://") {
				https = append(https, strings.TrimRight(base, "/")+"/")
			}
		}

		for _, tld := range entry[0] {
			servers[strings.ToLower(tld)] = https
		}
	}

	return servers, nil
}

func (s *Service) query(ctx context.Context, base, domain string) (Result, error) {
	target := base + "domain/" + url.PathEscape(domain)
	body, err := s.get(ctx, target, "application/rdap+json")

	if errors.Is(err, errNotFound) {
		return Result{}, ErrNotFound
	}
	if err != nil {
		return Result{}, ErrUpstream
	}

	var parsed rdapDomain
	if err := json.Unmarshal(body, &parsed); err != nil {
		return Result{}, ErrUpstream
	}

	host := ""
	if u, err := url.Parse(base); err == nil {
		host = u.Host
	}

	result := Result{Domain: domain, Status: nonNil(parsed.Status), Nameservers: []string{}, Source: host}

	if parsed.LDHName != "" {
		result.Domain = strings.ToLower(parsed.LDHName)
	}
	for _, event := range parsed.Events {
		switch event.Action {
		case "registration":
			result.RegisteredAt = event.Date
		case "expiration":
			result.ExpiresAt = event.Date
		case "last changed":
			result.UpdatedAt = event.Date
		}
	}
	for _, ns := range parsed.Nameservers {
		if ns.LDHName != "" {
			result.Nameservers = append(result.Nameservers, strings.ToLower(ns.LDHName))
		}
	}
	if parsed.SecureDNS != nil {
		result.DNSSEC = parsed.SecureDNS.DelegationSigned
	}

	result.Registrar = registrarName(parsed.Entities)

	return result, nil
}

var errNotFound = errors.New("not found")

func (s *Service) get(ctx context.Context, target, accept string) ([]byte, error) {
	req, err := http.NewRequestWithContext(ctx, http.MethodGet, target, nil)
	if err != nil {
		return nil, err
	}

	req.Header.Set("Accept", accept)
	req.Header.Set("User-Agent", "HelpMeDev-RDAP/1.0")

	resp, err := s.cfg.Client.Do(req)
	if err != nil {
		return nil, err
	}
	defer resp.Body.Close()

	switch {
	case resp.StatusCode == http.StatusNotFound:
		return nil, errNotFound
	case resp.StatusCode != http.StatusOK:
		return nil, fmt.Errorf("status %d", resp.StatusCode)
	}

	return io.ReadAll(io.LimitReader(resp.Body, maxBody))
}

func registrarName(entities []rdapEntity) string {
	for _, entity := range entities {
		for _, role := range entity.Roles {
			if role == "registrar" {
				if name := vcardFN(entity.VCardArray); name != "" {
					return name
				}
			}
		}

		if name := registrarName(entity.Entities); name != "" {
			return name
		}
	}

	return ""
}

// vcardFN extracts the "fn" property from a jCard (RFC 7095): ["vcard", [["version", {}, "text", "4.0"], ["fn", {}, "text", "Name"]]].
func vcardFN(array []json.RawMessage) string {
	if len(array) < 2 {
		return ""
	}

	var properties [][]json.RawMessage
	if err := json.Unmarshal(array[1], &properties); err != nil {
		return ""
	}

	for _, property := range properties {
		var name, value string
		if len(property) == 4 && json.Unmarshal(property[0], &name) == nil && name == "fn" && json.Unmarshal(property[3], &value) == nil {
			return value
		}
	}

	return ""
}

func nonNil(values []string) []string {
	if values == nil {
		return []string{}
	}

	return values
}
