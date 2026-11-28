package dns

import (
	"regexp"
	"slices"
	"strings"
)

var hostnamePattern = regexp.MustCompile(`^(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+(?:[a-z]{2,63}|xn--[a-z0-9-]{1,59})$`)

// Reserved or internal-only suffixes (RFC 6761, RFC 8375 and common private zones).
var reservedTLDs = []string{
	"localhost", "local", "localdomain", "internal", "intranet", "lan", "home", "corp",
	"private", "test", "invalid", "example", "onion", "arpa",
}

// ValidHostname mirrors the API's PublicHostname rule. It is enforced here as
// well so the service stays safe even if called by another client.
func ValidHostname(hostname string) bool {
	if len(hostname) > 253 || !hostnamePattern.MatchString(hostname) {
		return false
	}

	tld := hostname[strings.LastIndexByte(hostname, '.')+1:]

	return !slices.Contains(reservedTLDs, tld)
}
