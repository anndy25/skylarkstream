package server

import (
	"net"
	"net/url"
	"strings"
	"sync"
	"time"
)

const rateLimitWindow = time.Minute

type rateLimitEntry struct {
	windowStart time.Time
	requests    int
}

type requestLimiter struct {
	mu       sync.Mutex
	entries  map[string]rateLimitEntry
	limit    int
	capacity int
}

func newRequestLimiter(limit, capacity int) *requestLimiter {
	return &requestLimiter{entries: make(map[string]rateLimitEntry), limit: limit, capacity: capacity}
}

func (l *requestLimiter) allow(remoteAddr string) bool {
	key := clientIP(remoteAddr)
	now := time.Now()
	l.mu.Lock()
	defer l.mu.Unlock()

	entry, exists := l.entries[key]
	if exists && now.Sub(entry.windowStart) >= rateLimitWindow {
		entry = rateLimitEntry{windowStart: now}
	}
	if !exists {
		if len(l.entries) >= l.capacity {
			for address, candidate := range l.entries {
				if now.Sub(candidate.windowStart) >= rateLimitWindow {
					delete(l.entries, address)
				}
			}
		}
		if len(l.entries) >= l.capacity {
			return false
		}
		entry = rateLimitEntry{windowStart: now}
	}
	if entry.requests >= l.limit {
		return false
	}
	entry.requests++
	l.entries[key] = entry
	return true
}

func clientIP(remoteAddr string) string {
	host, _, err := net.SplitHostPort(remoteAddr)
	if err == nil {
		return host
	}
	return strings.Trim(remoteAddr, "[]")
}

func originAllowed(origin string, allowed []string) bool {
	requestOrigin, ok := normalizeOrigin(origin)
	if !ok {
		return false
	}
	for _, candidate := range allowed {
		if normalized, valid := normalizeOrigin(candidate); valid && normalized == requestOrigin {
			return true
		}
	}
	return false
}

func normalizeOrigin(raw string) (string, bool) {
	parsed, err := url.Parse(raw)
	if err != nil || parsed.Hostname() == "" || parsed.User != nil || parsed.RawQuery != "" || parsed.Fragment != "" || (parsed.Path != "" && parsed.Path != "/") {
		return "", false
	}
	scheme := strings.ToLower(parsed.Scheme)
	if scheme != "http" && scheme != "https" {
		return "", false
	}
	return scheme + "://" + strings.ToLower(parsed.Host), true
}
