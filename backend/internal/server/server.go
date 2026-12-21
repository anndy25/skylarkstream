package server

import (
	"context"
	"errors"
	"fmt"
	"net/http"
	"os/exec"
	"sync"
	"sync/atomic"
	"time"

	"github.com/gorilla/websocket"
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
	wsMu       sync.Mutex
	wsClosing  bool
	wsActive   map[*websocket.Conn]struct{}
	wsHandlers sync.WaitGroup
}

// New validates runtime dependencies and builds the HTTP server.
func New(cfg config.Config) (*Server, error) {
	if err := exec.Command(cfg.FFmpegPath, "-version").Run(); err != nil {
		return nil, fmt.Errorf("configured FFmpeg executable is unavailable")
	}

	s := &Server{
		config:    cfg,
		rateLimit: newRequestLimiter(cfg.WebSocketRequestsPerMinute, cfg.RateLimitClientCapacity),
		wsActive:  make(map[*websocket.Conn]struct{}),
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
	s.wsMu.Lock()
	s.wsClosing = true
	connections := make([]*websocket.Conn, 0, len(s.wsActive))
	for connection := range s.wsActive {
		connections = append(connections, connection)
	}
	s.wsMu.Unlock()

	for _, connection := range connections {
		_ = connection.WriteControl(websocket.CloseMessage, websocket.FormatCloseMessage(websocket.CloseGoingAway, "server shutting down"), time.Now().Add(time.Second))
		_ = connection.Close()
	}

	managerErr := s.streams.Close(ctx)
	handlersDone := make(chan struct{})
	go func() {
		s.wsHandlers.Wait()
		close(handlersDone)
	}()
	var handlerErr error
	select {
	case <-handlersDone:
	case <-ctx.Done():
		handlerErr = ctx.Err()
	}
	serverErr := s.httpServer.Shutdown(ctx)
	return errors.Join(managerErr, handlerErr, serverErr)
}

func (s *Server) registerWebSocket(connection *websocket.Conn) bool {
	s.wsMu.Lock()
	defer s.wsMu.Unlock()
	if s.wsClosing {
		return false
	}
	s.wsActive[connection] = struct{}{}
	s.wsHandlers.Add(1)
	return true
}

func (s *Server) unregisterWebSocket(connection *websocket.Conn) {
	s.wsMu.Lock()
	delete(s.wsActive, connection)
	s.wsMu.Unlock()
	s.wsHandlers.Done()
}

// Ready reports whether required runtime dependencies are available.
func (s *Server) Ready() bool { return s.ready.Load() }
