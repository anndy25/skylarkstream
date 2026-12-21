package rtspurl

import (
	"context"
	"errors"
	"fmt"
	"net"
	"net/url"
	"strconv"
	"strings"
	"time"
)

const maxURLLength = 2048

var (
	ErrInvalid   = errors.New("invalid RTSP URL")
	ErrForbidden = errors.New("RTSP destination is not allowed")
)

// Validate checks RTSP syntax and resolves the destination against the egress policy.
// Private addresses are permitted only when they belong to a configured camera CIDR.
func Validate(ctx context.Context, raw string, allowed []*net.IPNet, timeout time.Duration) error {
	return ValidateWithHosts(ctx, raw, allowed, nil, timeout)
}

// ValidateWithHosts checks RTSP syntax and applies CIDR and exact-host egress rules.
func ValidateWithHosts(ctx context.Context, raw string, allowed []*net.IPNet, allowedHosts []string, timeout time.Duration) error {
	if len(raw) == 0 || len(raw) > maxURLLength {
		return ErrInvalid
	}
	u, err := url.Parse(raw)
	if err != nil || u.Opaque != "" || u.Host == "" || u.Hostname() == "" || u.Fragment != "" {
		return ErrInvalid
	}
	if strings.HasSuffix(u.Host, ":") {
		return ErrInvalid
	}
	if !strings.EqualFold(u.Scheme, "rtsp") && !strings.EqualFold(u.Scheme, "rtsps") {
		return ErrInvalid
	}
	if port := u.Port(); port != "" {
		number, parseErr := strconv.Atoi(port)
		if parseErr != nil || number < 1 || number > 65535 {
			return ErrInvalid
		}
	}

	lookupCtx, cancel := context.WithTimeout(ctx, timeout)
	defer cancel()
	host := strings.TrimSuffix(u.Hostname(), ".")
	if hostAllowed(host, allowedHosts) {
		return nil
	}
	addresses := net.ParseIP(host)
	if addresses != nil {
		return validateIP(addresses, allowed)
	}
	resolved, err := net.DefaultResolver.LookupIPAddr(lookupCtx, host)
	if err != nil || len(resolved) == 0 {
		return fmt.Errorf("%w: host could not be resolved", ErrInvalid)
	}
	for _, address := range resolved {
		if err := validateIP(address.IP, allowed); err != nil {
			return err
		}
	}
	return nil
}

func hostAllowed(host string, allowed []string) bool {
	host = strings.TrimSuffix(strings.ToLower(host), ".")
	for _, allowedHost := range allowed {
		if host == strings.TrimSuffix(strings.ToLower(allowedHost), ".") {
			return true
		}
	}
	return false
}

func validateIP(ip net.IP, allowed []*net.IPNet) error {
	if ipv4 := ip.To4(); ipv4 != nil {
		ip = ipv4
	}
	for _, network := range allowed {
		if network.Contains(ip) {
			return nil
		}
	}
	if ip == nil || ip.IsUnspecified() || ip.IsLoopback() || ip.IsMulticast() || ip.IsLinkLocalUnicast() || ip.IsLinkLocalMulticast() || ip.IsPrivate() {
		return ErrForbidden
	}
	// 100.100.100.200 is used as a cloud metadata endpoint by some providers.
	if ip.Equal(net.ParseIP("100.100.100.200")) {
		return ErrForbidden
	}
	return nil
}
