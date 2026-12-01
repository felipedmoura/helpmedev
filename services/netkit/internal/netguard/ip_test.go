package netguard

import (
	"net/netip"
	"testing"
)

// The SSRF guard of every outbound connection (ADR 0017): each case is a way to reach something that is not the
// public internet, written the way an attacker would.
func TestIsPublicRejectsNonPublicAddresses(t *testing.T) {
	blocked := []string{
		"127.0.0.1", "127.255.255.254", "0.0.0.0", "0.1.2.3", "10.0.0.1", "172.16.0.1", "172.31.255.255",
		"192.168.1.1", "169.254.169.254", "100.64.0.1", "100.127.255.255", "192.0.0.8", "192.0.2.1",
		"198.18.0.1", "198.51.100.7", "203.0.113.9", "224.0.0.1", "239.255.255.250", "240.0.0.1",
		"255.255.255.255", "192.88.99.1",
		"::", "::1", "fe80::1", "fc00::1", "fd12:3456::1", "ff02::1", "fec0::1",
		"::ffff:127.0.0.1", "::ffff:10.0.0.1", "::ffff:169.254.169.254", // IPv4-mapped
		"::7f00:1", "::a00:1", // IPv4-compatible
		"64:ff9b::7f00:1", "64:ff9b::a9fe:a9fe", "64:ff9b:1::a00:1", // NAT64
		"2001:0:4136:e378:8000:63bf:3fff:fdd2", // Teredo
		"2002:7f00:1::1",                       // 6to4 of 127.0.0.1
		"100::1", "2001:db8::1", "2001:10::1", "2001:20::1",
	}

	for _, raw := range blocked {
		if IsPublic(netip.MustParseAddr(raw)) {
			t.Errorf("IsPublic(%s) = true, want false", raw)
		}
	}
}

func TestIsPublicAcceptsPublicAddresses(t *testing.T) {
	public := []string{
		"1.1.1.1", "8.8.8.8", "93.184.215.14", "200.147.67.142", "100.128.0.1", "198.20.0.1",
		"2606:4700:4700::1111", "2001:4860:4860::8888", "::ffff:8.8.8.8",
	}

	for _, raw := range public {
		if !IsPublic(netip.MustParseAddr(raw)) {
			t.Errorf("IsPublic(%s) = false, want true", raw)
		}
	}
}

func TestIsPublicRejectsTheZeroValue(t *testing.T) {
	if IsPublic(netip.Addr{}) {
		t.Error("IsPublic(zero Addr) = true, want false")
	}
}
