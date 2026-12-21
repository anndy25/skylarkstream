package server

import (
	"context"
	"fmt"
	"net/http"
	"os/exec"
	"sync/atomic"
	"time"

	"rtsp-stream-viewer/internal/config"
	"rtsp-stream-viewer/internal/ffmpeg"
	"rtsp-stream-viewer/internal/stream"
)

// Server owns the HTTP server and its readiness state.
type Server struct {
	httpServer *http.Server
	config     config.Config
	rateLimit  *requestLimiter
	streams    *stream.Manager
	ready      atomic.Bool
}

// New validates runtime dependencies and builds the HTTP server.
func New(cfg config.Config) (*Server, error) {
	if err := exec.Command(cfg.FFmpegPath, "-version").Run(); err != nil {
		return nil, fmt.Errorf("configured FFmpeg executable is unavailable")
	}

	s := &Server{
		config:    cfg,
		rateLimit: newRequestLimiter(cfg.WebSocketRequestsPerMinute, cfg.RateLimitClientCapacity),
	}
	s.streams = stream.NewManager(cfg, ffmpeg.New(cfg))
	s.ready.Store(true)
	s.httpServer = &http.Server{
		Addr:              cfg.ListenAddress,
		Handler:           newRouter(s),
		ReadHeaderTimeout: 5 * time.Second,
		IdleTimeout:       60 * time.Second,
	}
	return s, nil
}

// Listen starts serving HTTP requests.
func (s *Server) Listen() error { return s.httpServer.ListenAndServe() }

// Shutdown gracefully stops the HTTP server.
func (s *Server) Shutdown(ctx context.Context) error {
	s.ready.Store(false)
	managerErr := s.streams.Close(ctx)
	serverErr := s.httpServer.Shutdown(ctx)
	if managerErr != nil {
		return managerErr
	}
	return serverErr
}

// Ready reports whether required runtime dependencies are available.
func (s *Server) Ready() bool { return s.ready.Load() }
