package webinspect

import (
	"net/netip"

	"helpmedev/netkit/internal/netguard"
)

// IsPublic reports whether addr is a globally routable unicast address (see netguard.IsPublic).
func IsPublic(addr netip.Addr) bool { return netguard.IsPublic(addr) }
