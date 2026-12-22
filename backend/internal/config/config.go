package config

import (
	"fmt"
	"net"
	"net/url"
	"os"
	"strconv"
	"strings"
	"time"
)

// Config contains the environment-backed settings used by the backend.
type Config struct {
	ListenAddress              string
	Environment                string
	FFmpegPath                 string
	AllowedOrigins             []string
	WebSocketRequestsPerMinute int
	RateLimitClientCapacity    int
	MaxActivePipelines         int
	MaxViewersPerPipeline      int
	SubscriberQueueSize        int
	SubscriberQueueBytes       int
	PipelineIdleTimeout        time.Duration
	RTSPConnectTimeout         time.Duration
	FFmpegStartupTimeout       time.Duration
	FFmpegStallTimeout         time.Duration
	WebSocketPingInterval      time.Duration
	WebSocketPongTimeout       time.Duration
	WebSocketWriteTimeout      time.Duration
	FFmpegRestartMaxAttempts   int
	AllowedCameraCIDRs         []*net.IPNet
	AllowedCameraHosts         []string
}

// Load reads settings from the environment and validates their basic form.
func Load() (Config, error) {
	port := env("PORT", env("APP_PORT", "8080"))
	portNumber, err := strconv.Atoi(port)
	if err != nil || portNumber < 1 || portNumber > 65535 {
		return Config{}, fmt.Errorf("PORT/APP_PORT must be an integer from 1 to 65535")
	}
	cfg := Config{
		ListenAddress:              ":" + port,
		Environment:                env("APP_ENV", "development"),
		FFmpegPath:                 env("FFMPEG_PATH", "ffmpeg"),
		AllowedOrigins:             splitList(env("ALLOWED_ORIGINS", "http://localhost:5173")),
		WebSocketRequestsPerMinute: 30,
		RateLimitClientCapacity:    4096,
		MaxActivePipelines:         20,
		MaxViewersPerPipeline:      50,
		SubscriberQueueSize:        64,
		SubscriberQueueBytes:       32 << 20,
		PipelineIdleTimeout:        30 * time.Second,
		RTSPConnectTimeout:         15 * time.Second,
		FFmpegStartupTimeout:       20 * time.Second,
		FFmpegStallTimeout:         15 * time.Second,
		WebSocketPingInterval:      15 * time.Second,
		WebSocketPongTimeout:       45 * time.Second,
		WebSocketWriteTimeout:      10 * time.Second,
		FFmpegRestartMaxAttempts:   5,
	}
	if len(cfg.AllowedOrigins) == 0 {
		return Config{}, fmt.Errorf("ALLOWED_ORIGINS must include at least one origin")
	}
	for _, origin := range cfg.AllowedOrigins {
		if err := validateOrigin(origin); err != nil {
			return Config{}, fmt.Errorf("invalid ALLOWED_ORIGINS entry: %w", err)
		}
	}

	if cfg.MaxActivePipelines, err = positiveInt("MAX_ACTIVE_PIPELINES", cfg.MaxActivePipelines); err != nil {
		return Config{}, err
	}
	if cfg.WebSocketRequestsPerMinute, err = positiveInt("WS_REQUESTS_PER_MINUTE", cfg.WebSocketRequestsPerMinute); err != nil {
		return Config{}, err
	}
	if cfg.RateLimitClientCapacity, err = positiveInt("RATE_LIMIT_CLIENT_CAPACITY", cfg.RateLimitClientCapacity); err != nil {
		return Config{}, err
	}
	if cfg.MaxViewersPerPipeline, err = positiveInt("MAX_VIEWERS_PER_PIPELINE", cfg.MaxViewersPerPipeline); err != nil {
		return Config{}, err
	}
	if cfg.SubscriberQueueSize, err = positiveInt("SUBSCRIBER_QUEUE_SIZE", cfg.SubscriberQueueSize); err != nil {
		return Config{}, err
	}
	if cfg.SubscriberQueueSize < 3 {
		return Config{}, fmt.Errorf("SUBSCRIBER_QUEUE_SIZE must be at least 3 for state, initialization, and media data")
	}
	if cfg.SubscriberQueueBytes, err = positiveInt("SUBSCRIBER_QUEUE_BYTES", cfg.SubscriberQueueBytes); err != nil {
		return Config{}, err
	}
	if cfg.FFmpegRestartMaxAttempts, err = nonNegativeInt("FFMPEG_RESTART_MAX_ATTEMPTS", cfg.FFmpegRestartMaxAttempts); err != nil {
		return Config{}, err
	}
	if cfg.PipelineIdleTimeout, err = duration("PIPELINE_IDLE_TIMEOUT", cfg.PipelineIdleTimeout); err != nil {
		return Config{}, err
	}
	if cfg.RTSPConnectTimeout, err = duration("RTSP_CONNECT_TIMEOUT", cfg.RTSPConnectTimeout); err != nil {
		return Config{}, err
	}
	if cfg.FFmpegStartupTimeout, err = duration("FFMPEG_STARTUP_TIMEOUT", cfg.FFmpegStartupTimeout); err != nil {
		return Config{}, err
	}
	if cfg.FFmpegStallTimeout, err = duration("FFMPEG_STALL_TIMEOUT", cfg.FFmpegStallTimeout); err != nil {
		return Config{}, err
	}
	if cfg.WebSocketPingInterval, err = duration("WS_PING_INTERVAL", cfg.WebSocketPingInterval); err != nil {
		return Config{}, err
	}
	if cfg.WebSocketPongTimeout, err = duration("WS_PONG_TIMEOUT", cfg.WebSocketPongTimeout); err != nil {
		return Config{}, err
	}
	if cfg.WebSocketWriteTimeout, err = duration("WS_WRITE_TIMEOUT", cfg.WebSocketWriteTimeout); err != nil {
		return Config{}, err
	}
	if cfg.PipelineIdleTimeout <= 0 || cfg.RTSPConnectTimeout <= 0 || cfg.FFmpegStartupTimeout <= 0 || cfg.FFmpegStallTimeout <= 0 || cfg.WebSocketPingInterval <= 0 || cfg.WebSocketPongTimeout <= 0 || cfg.WebSocketWriteTimeout <= 0 {
		return Config{}, fmt.Errorf("timeouts must be greater than zero")
	}
	if cfg.WebSocketPingInterval >= cfg.WebSocketPongTimeout {
		return Config{}, fmt.Errorf("WS_PING_INTERVAL must be shorter than WS_PONG_TIMEOUT")
	}

	for _, rawCIDR := range splitList(os.Getenv("ALLOWED_CAMERA_CIDRS")) {
		_, network, parseErr := net.ParseCIDR(rawCIDR)
		if parseErr != nil {
			return Config{}, fmt.Errorf("invalid ALLOWED_CAMERA_CIDRS entry %q: %w", rawCIDR, parseErr)
		}
		cfg.AllowedCameraCIDRs = append(cfg.AllowedCameraCIDRs, network)
	}
	for _, rawHost := range splitList(os.Getenv("ALLOWED_CAMERA_HOSTS")) {
		host := strings.ToLower(strings.TrimSuffix(strings.TrimSpace(rawHost), "."))
		parsed, parseErr := url.Parse("rtsp://" + host)
		if parseErr != nil || host == "" || parsed.Host != host || parsed.Hostname() != host || parsed.User != nil {
			return Config{}, fmt.Errorf("invalid ALLOWED_CAMERA_HOSTS entry %q", rawHost)
		}
		cfg.AllowedCameraHosts = append(cfg.AllowedCameraHosts, host)
	}
	return cfg, nil
}

func validateOrigin(raw string) error {
	if raw == "*" {
		return fmt.Errorf("wildcard origins are not allowed")
	}
	u, err := url.Parse(raw)
	if err != nil || (u.Scheme != "http" && u.Scheme != "https") || u.Hostname() == "" || u.User != nil || u.RawQuery != "" || u.Fragment != "" || (u.Path != "" && u.Path != "/") {
		return fmt.Errorf("origin must be an HTTP or HTTPS origin without credentials, path, or query")
	}
	if u.Port() != "" {
		port, err := strconv.Atoi(u.Port())
		if err != nil || port < 1 || port > 65535 {
			return fmt.Errorf("origin has an invalid port")
		}
	}
	return nil
}

func env(key, fallback string) string {
	if value := strings.TrimSpace(os.Getenv(key)); value != "" {
		return value
	}
	return fallback
}

func splitList(value string) []string {
	var values []string
	for _, item := range strings.Split(value, ",") {
		if item = strings.TrimSpace(item); item != "" {
			values = append(values, item)
		}
	}
	return values
}

func positiveInt(key string, fallback int) (int, error) {
	value, err := nonNegativeInt(key, fallback)
	if err != nil {
		return 0, err
	}
	if value == 0 {
		return 0, fmt.Errorf("%s must be greater than zero", key)
	}
	return value, nil
}

func nonNegativeInt(key string, fallback int) (int, error) {
	raw := strings.TrimSpace(os.Getenv(key))
	if raw == "" {
		return fallback, nil
	}
	value, err := strconv.Atoi(raw)
	if err != nil || value < 0 {
		return 0, fmt.Errorf("%s must be a non-negative integer", key)
	}
	return value, nil
}

func duration(key string, fallback time.Duration) (time.Duration, error) {
	raw := strings.TrimSpace(os.Getenv(key))
	if raw == "" {
		return fallback, nil
	}
	value, err := time.ParseDuration(raw)
	if err != nil || value <= 0 {
		return 0, fmt.Errorf("%s must be a positive duration", key)
	}
	return value, nil
}
