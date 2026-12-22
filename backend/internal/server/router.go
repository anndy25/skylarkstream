package server

import (
	"errors"
	"net/http"
	"time"

	"github.com/gin-gonic/gin"
	"github.com/gorilla/websocket"
	"rtsp-stream-viewer/internal/rtspurl"
	"rtsp-stream-viewer/internal/stream"
)

func newRouter(s *Server) http.Handler {
	router := gin.New()
	router.Use(gin.Recovery())
	healthHandler := func(c *gin.Context) {
		if !s.Ready() {
			c.JSON(http.StatusServiceUnavailable, gin.H{"status": "unhealthy"})
			return
		}
		c.JSON(http.StatusOK, gin.H{"status": "ok"})
	}
	router.GET("/", healthHandler)
	router.GET("/health", healthHandler)
	router.GET("/ws", s.watchStream)
	return router
}

func (s *Server) watchStream(c *gin.Context) {
	if !s.Ready() {
		c.JSON(http.StatusServiceUnavailable, gin.H{"error": "stream service is shutting down"})
		return
	}
	if !s.rateLimit.allow(c.Request.RemoteAddr) {
		c.Header("Retry-After", "60")
		c.JSON(http.StatusTooManyRequests, gin.H{"error": "too many connection requests"})
		return
	}
	if !originAllowed(c.GetHeader("Origin"), s.config.AllowedOrigins) {
		c.JSON(http.StatusForbidden, gin.H{"error": "origin is not allowed"})
		return
	}
	if err := rtspurl.ValidateWithHosts(c.Request.Context(), c.Query("url"), s.config.AllowedCameraCIDRs, s.config.AllowedCameraHosts, s.config.RTSPConnectTimeout); err != nil {
		if errors.Is(err, rtspurl.ErrForbidden) {
			c.JSON(http.StatusForbidden, gin.H{"error": "RTSP destination is not allowed"})
			return
		}
		c.JSON(http.StatusBadRequest, gin.H{"error": "a valid RTSP URL is required"})
		return
	}
	subscription, err := s.streams.Subscribe(c.Query("url"))
	if err != nil {
		c.JSON(http.StatusServiceUnavailable, gin.H{"error": "stream capacity is unavailable"})
		return
	}

	upgrader := websocket.Upgrader{
		ReadBufferSize:  4096,
		WriteBufferSize: 4096,
		CheckOrigin: func(request *http.Request) bool {
			return originAllowed(request.Header.Get("Origin"), s.config.AllowedOrigins)
		},
	}
	connection, err := upgrader.Upgrade(c.Writer, c.Request, nil)
	if err != nil {
		subscription.Close()
		return
	}
	if !s.registerWebSocket(connection) {
		_ = connection.Close()
		subscription.Close()
		return
	}
	defer s.unregisterWebSocket(connection)
	defer connection.Close()
	defer subscription.Close()

	if err := writeState(connection, s.config.WebSocketWriteTimeout, "starting"); err != nil {
		return
	}
	connection.SetReadLimit(1024)
	if err := connection.SetReadDeadline(time.Now().Add(s.config.WebSocketPongTimeout)); err != nil {
		return
	}
	connection.SetPongHandler(func(string) error {
		return connection.SetReadDeadline(time.Now().Add(s.config.WebSocketPongTimeout))
	})

	readErr := make(chan error, 1)
	go func() {
		for {
			if _, _, readError := connection.ReadMessage(); readError != nil {
				readErr <- readError
				return
			}
		}
	}()

	pingTicker := time.NewTicker(s.config.WebSocketPingInterval)
	defer pingTicker.Stop()
	live := false
	for {
		select {
		case event := <-subscription.Events:
			subscription.Release(event)
			if event.State != "" {
				if event.State == "reconnecting" {
					live = false
				} else if event.State == "live" {
					live = true
				}
				if err := writeState(connection, s.config.WebSocketWriteTimeout, event.State); err != nil {
					return
				}
			}
			if event.Unit != nil {
				if !event.Unit.Initialization && !live {
					if err := writeState(connection, s.config.WebSocketWriteTimeout, "live"); err != nil {
						return
					}
					live = true
				}
				if err := writeMedia(connection, s.config.WebSocketWriteTimeout, event.Unit.Data); err != nil {
					return
				}
			}
		case <-subscription.Done():
			writeSubscriptionEnd(connection, s.config.WebSocketWriteTimeout, subscription.Err())
			return
		case readError := <-readErr:
			var closeError *websocket.CloseError
			if errors.As(readError, &closeError) {
				_ = connection.WriteControl(websocket.CloseMessage, websocket.FormatCloseMessage(closeError.Code, ""), time.Now().Add(s.config.WebSocketWriteTimeout))
			}
			return
		case <-pingTicker.C:
			deadline := time.Now().Add(s.config.WebSocketWriteTimeout)
			if err := connection.WriteControl(websocket.PingMessage, nil, deadline); err != nil {
				return
			}
		}
	}
}

type stateMessage struct {
	Type  string `json:"type"`
	State string `json:"state"`
}

func writeState(connection *websocket.Conn, timeout time.Duration, state string) error {
	if err := connection.SetWriteDeadline(time.Now().Add(timeout)); err != nil {
		return err
	}
	return connection.WriteJSON(stateMessage{Type: "state", State: state})
}

func writeMedia(connection *websocket.Conn, timeout time.Duration, data []byte) error {
	if err := connection.SetWriteDeadline(time.Now().Add(timeout)); err != nil {
		return err
	}
	return connection.WriteMessage(websocket.BinaryMessage, data)
}

func writeSubscriptionEnd(connection *websocket.Conn, timeout time.Duration, reason error) {
	code := websocket.CloseNormalClosure
	if errors.Is(reason, stream.ErrSlowSubscriber) {
		_ = writeState(connection, timeout, "reconnecting")
		code = websocket.CloseTryAgainLater
	} else if reason != nil && !errors.Is(reason, stream.ErrManagerClosed) {
		_ = writeState(connection, timeout, "error")
		code = websocket.CloseInternalServerErr
	}
	_ = connection.WriteControl(websocket.CloseMessage, websocket.FormatCloseMessage(code, ""), time.Now().Add(timeout))
}
