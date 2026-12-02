// Package tlscheck connects to a public host over TLS and reports what a client would see: the negotiated session,
// the certificate chain, whether it is trusted for the host, and which protocol versions the server accepts.
//
// Like webinspect it connects to user-chosen hosts, so every connection is dialed through webinspect.DialPublic
// (public addresses only, resolved here) and the target is restricted to public hostnames on a short list of TLS ports.
// No application data is ever sent: each connection ends right after the handshake.
package tlscheck

import (
	"context"
	"crypto/ecdsa"
	"crypto/ed25519"
	"crypto/rsa"
	"crypto/sha256"
	"crypto/tls"
	"crypto/x509"
	"encoding/hex"
	"encoding/pem"
	"errors"
	"fmt"
	"net"
	"net/netip"
	"strings"
	"sync"
	"time"

	"helpmedev/netkit/internal/dns"
	"helpmedev/netkit/internal/webinspect"
)

const (
	defaultPort = 443
	maxChain    = 10
)

// ErrInvalidTarget is returned for hosts and ports that may not be checked.
var ErrInvalidTarget = errors.New("host must be a public hostname and the port one of 443, 465, 636, 853, 993, 995 or 8443")

// allowedPorts are TLS-on-connect ports (HTTPS, SMTPS, LDAPS, DoT, IMAPS, POP3S, alternate HTTPS). STARTTLS ports are
// excluded on purpose: speaking another protocol first would turn this into a general-purpose port prober.
var allowedPorts = map[int]bool{443: true, 465: true, 636: true, 853: true, 993: true, 995: true, 8443: true}

// Config tunes the checker.
type Config struct {
	Resolver webinspect.Resolver
	// Timeout bounds the whole check (the session and every protocol probe).
	Timeout time.Duration
	// Allow overrides the public-address check. Tests only; nil means webinspect.IsPublic.
	Allow func(netip.Addr) bool
	// Roots overrides the system roots used to verify certificates. Tests only.
	Roots *x509.CertPool
	// Now is the clock used for validity.
	Now func() time.Time
	// AnyPort lifts the port allow-list. Tests only (httptest listens on random ports).
	AnyPort bool
}

// Service performs checks.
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
	if cfg.Now == nil {
		cfg.Now = time.Now
	}

	return &Service{cfg: cfg}
}

// Result is the JSON contract of a check.
type Result struct {
	Host       string `json:"host"`
	Port       int    `json:"port"`
	DurationMs int64  `json:"duration_ms"`
	// Error is a stable code when no session could be established: blocked_address, dns_failed, connect_failed,
	// tls_failed, timeout.
	Error     string        `json:"error,omitempty"`
	Session   *Session      `json:"session,omitempty"`
	Trust     *Trust        `json:"trust,omitempty"`
	Chain     []Certificate `json:"chain"`
	Protocols []Protocol    `json:"protocols"`
}

// Session is what the default handshake negotiated.
type Session struct {
	Version     string `json:"version"`
	CipherSuite string `json:"cipher_suite"`
	ALPN        string `json:"alpn,omitempty"`
	OCSPStapled bool   `json:"ocsp_stapled"`
}

// Trust is the verdict of verifying the chain for the host with the system roots.
type Trust struct {
	Trusted         bool `json:"trusted"`
	HostnameMatches bool `json:"hostname_matches"`
	// VerifyError is a stable code: expired, not_yet_valid, unknown_authority, hostname_mismatch, incompatible_usage, invalid.
	VerifyError string `json:"verify_error,omitempty"`
}

// Certificate describes one certificate of the chain, leaf first.
type Certificate struct {
	Subject      string    `json:"subject"`
	Issuer       string    `json:"issuer"`
	NotBefore    time.Time `json:"not_before"`
	NotAfter     time.Time `json:"not_after"`
	DaysLeft     int       `json:"days_left"`
	DNSNames     []string  `json:"dns_names"`
	IPAddresses  []string  `json:"ip_addresses"`
	KeyType      string    `json:"key_type"`
	SignatureAlg string    `json:"signature_algorithm"`
	Serial       string    `json:"serial"`
	SHA256       string    `json:"sha256"`
	IsCA         bool      `json:"is_ca"`
	PEM          string    `json:"pem"`
}

// Protocol reports whether the server completes a handshake restricted to one protocol version.
type Protocol struct {
	Name      string `json:"name"`
	Supported bool   `json:"supported"`
}

var probedVersions = []uint16{tls.VersionTLS10, tls.VersionTLS11, tls.VersionTLS12, tls.VersionTLS13}

// Check validates the target, performs the default handshake and probes each protocol version concurrently.
func (s *Service) Check(ctx context.Context, rawHost string, port int) (Result, error) {
	host := strings.ToLower(strings.TrimSpace(rawHost))

	if port == 0 {
		port = defaultPort
	}

	if !dns.ValidHostname(host) || strings.Contains(host, "_") || (!s.cfg.AnyPort && !allowedPorts[port]) || port < 1 || port > 65535 {
		return Result{}, ErrInvalidTarget
	}

	ctx, cancel := context.WithTimeout(ctx, s.cfg.Timeout)
	defer cancel()

	started := time.Now()
	result := Result{Host: host, Port: port, Chain: []Certificate{}, Protocols: []Protocol{}}

	// The default handshake goes first: a host that cannot be reached is not probed four more times.
	state, err := s.handshake(ctx, host, port, 0, 0)
	if err != nil {
		result.Error = classify(ctx, err)
		result.DurationMs = time.Since(started).Milliseconds()

		return result, nil
	}

	result.Protocols = s.probeVersions(ctx, host, port)
	result.DurationMs = time.Since(started).Milliseconds()

	result.Session = &Session{
		Version:     tls.VersionName(state.Version),
		CipherSuite: tls.CipherSuiteName(state.CipherSuite),
		ALPN:        state.NegotiatedProtocol,
		OCSPStapled: len(state.OCSPResponse) > 0,
	}
	result.Chain = s.describeChain(state.PeerCertificates)
	result.Trust = s.verify(state.PeerCertificates, host)

	return result, nil
}

// probeVersions tries each protocol version on its own, concurrently.
func (s *Service) probeVersions(ctx context.Context, host string, port int) []Protocol {
	protocols := make([]Protocol, len(probedVersions))

	var wg sync.WaitGroup

	for i, version := range probedVersions {
		wg.Add(1)

		go func() {
			defer wg.Done()

			_, err := s.handshake(ctx, host, port, version, version)
			protocols[i] = Protocol{Name: tls.VersionName(version), Supported: err == nil}
		}()
	}

	wg.Wait()

	return protocols
}

// handshake connects, completes the TLS handshake with the given version bounds (0 means the library defaults) and
// closes the connection without sending anything.
func (s *Service) handshake(ctx context.Context, host string, port int, minVersion, maxVersion uint16) (*tls.ConnectionState, error) {
	conn, err := webinspect.DialPublic(ctx, s.cfg.Resolver, s.cfg.Allow, "tcp", net.JoinHostPort(host, fmt.Sprint(port)))
	if err != nil {
		return nil, err
	}
	defer conn.Close()

	config := &tls.Config{
		ServerName: host,
		NextProtos: []string{"h2", "http/1.1"},
		MinVersion: minVersion,
		MaxVersion: maxVersion,
		// Verification is done by verify() so an untrusted or expired certificate can still be reported.
		InsecureSkipVerify: true, //nolint:gosec // see above
	}

	if deadline, ok := ctx.Deadline(); ok {
		_ = conn.SetDeadline(deadline)
	}

	client := tls.Client(conn, config)
	if err := client.HandshakeContext(ctx); err != nil {
		return nil, err
	}

	state := client.ConnectionState()

	return &state, nil
}

func (s *Service) verify(chain []*x509.Certificate, host string) *Trust {
	if len(chain) == 0 {
		return &Trust{VerifyError: "invalid"}
	}

	intermediates := x509.NewCertPool()
	for _, cert := range chain[1:] {
		intermediates.AddCert(cert)
	}

	_, err := chain[0].Verify(x509.VerifyOptions{DNSName: host, Intermediates: intermediates, Roots: s.cfg.Roots, CurrentTime: s.cfg.Now()})
	hostnameErr := chain[0].VerifyHostname(host)

	return &Trust{Trusted: err == nil, HostnameMatches: hostnameErr == nil, VerifyError: verifyCode(err)}
}

func verifyCode(err error) string {
	if err == nil {
		return ""
	}

	var invalid x509.CertificateInvalidError
	var unknown x509.UnknownAuthorityError
	var hostname x509.HostnameError

	switch {
	case errors.As(err, &hostname):
		return "hostname_mismatch"
	case errors.As(err, &unknown):
		return "unknown_authority"
	case errors.As(err, &invalid):
		switch invalid.Reason {
		case x509.Expired:
			return "expired"
		case x509.IncompatibleUsage:
			return "incompatible_usage"
		default:
			return "invalid"
		}
	default:
		return "invalid"
	}
}

func (s *Service) describeChain(chain []*x509.Certificate) []Certificate {
	now := s.cfg.Now()
	out := make([]Certificate, 0, min(len(chain), maxChain))

	for _, cert := range chain {
		if len(out) == maxChain {
			break
		}

		fingerprint := sha256.Sum256(cert.Raw)
		ips := make([]string, 0, len(cert.IPAddresses))

		for _, ip := range cert.IPAddresses {
			ips = append(ips, ip.String())
		}

		out = append(out, Certificate{
			Subject:      cert.Subject.String(),
			Issuer:       cert.Issuer.String(),
			NotBefore:    cert.NotBefore.UTC(),
			NotAfter:     cert.NotAfter.UTC(),
			DaysLeft:     int(cert.NotAfter.Sub(now).Hours() / 24),
			DNSNames:     append([]string{}, cert.DNSNames...),
			IPAddresses:  ips,
			KeyType:      keyType(cert),
			SignatureAlg: cert.SignatureAlgorithm.String(),
			Serial:       strings.ToUpper(cert.SerialNumber.Text(16)),
			SHA256:       hex.EncodeToString(fingerprint[:]),
			IsCA:         cert.IsCA,
			PEM:          string(pem.EncodeToMemory(&pem.Block{Type: "CERTIFICATE", Bytes: cert.Raw})),
		})
	}

	return out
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

// classify maps a failure to a stable code. Dial errors already carry one (see webinspect.DialPublic).
func classify(ctx context.Context, err error) string {
	switch {
	case errors.Is(ctx.Err(), context.DeadlineExceeded) || isTimeout(err):
		return "timeout"
	case isDialCode(err.Error()):
		return err.Error()
	default:
		return "tls_failed"
	}
}

func isDialCode(code string) bool {
	switch code {
	case "dns_failed", "blocked_address", "connect_failed":
		return true
	default:
		return false
	}
}

func isTimeout(err error) bool {
	var netErr net.Error

	return errors.As(err, &netErr) && netErr.Timeout()
}
