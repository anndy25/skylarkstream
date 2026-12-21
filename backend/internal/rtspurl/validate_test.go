package rtspurl

import (
	"context"
	"errors"
	"net"
	"strings"
	"testing"
	"time"
)

func TestValidateRejectsMalformedURLs(t *testing.T) {
	for _, raw := range []string{
		"",
		"http://example.com/live",
		"rtsp:///live",
		"rtsp://127.0.0.1:bad/live",
		"rtsp://127.0.0.1:/live",
		"rtsp://127.0.0.1/live#fragment",
		"rtsp://" + strings.Repeat("a", maxURLLength) + "/live",
	} {
		if err := Validate(context.Background(), raw, nil, time.Second); !errors.Is(err, ErrInvalid) {
			t.Errorf("Validate(%q) error = %v, want ErrInvalid", raw, err)
		}
	}
}

func TestValidateAppliesDestinationPolicy(t *testing.T) {
	for _, raw := range []string{
		"rtsp://127.0.0.1/live",
		"rtsp://169.254.169.254/latest/meta-data",
		"rtsp://192.168.10.4/live",
	} {
		if err := Validate(context.Background(), raw, nil, time.Second); !errors.Is(err, ErrForbidden) {
			t.Errorf("Validate(%q) error = %v, want ErrForbidden", raw, err)
		}
	}

	_, allowed, err := net.ParseCIDR("192.168.10.0/24")
	if err != nil {
		t.Fatal(err)
	}
	if err := Validate(context.Background(), "rtsp://192.168.10.4/live", []*net.IPNet{allowed}, time.Second); err != nil {
		t.Fatalf("Validate() for an allowed camera network = %v", err)
	}
}

func TestValidateAcceptsPublicLiteralAndValidPort(t *testing.T) {
	for _, raw := range []string{
		"rtsp://1.1.1.1:554/live",
		"rtsps://[2606:4700:4700::1111]:322/live",
	} {
		if err := Validate(context.Background(), raw, nil, time.Second); err != nil {
			t.Errorf("Validate(%q) error = %v", raw, err)
		}
	}
}

func TestValidateWithHostsAllowsOnlyExactConfiguredHost(t *testing.T) {
	if err := ValidateWithHosts(context.Background(), "rtsp://MediaMTX:8554/camera1", nil, []string{"mediamtx"}, time.Second); err != nil {
		t.Fatalf("ValidateWithHosts() for configured service host = %v", err)
	}
	if err := ValidateWithHosts(context.Background(), "rtsp://127.0.0.1:8554/camera1", nil, []string{"mediamtx"}, time.Second); !errors.Is(err, ErrForbidden) {
		t.Fatalf("ValidateWithHosts() for an unconfigured private address error = %v, want ErrForbidden", err)
	}
	if hostAllowed("mediamtx.evil", []string{"mediamtx"}) {
		t.Fatal("hostAllowed() accepted a non-exact hostname")
	}
}
