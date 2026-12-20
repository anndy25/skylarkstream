package server

import (
	"errors"
	"net/http"

	"github.com/gin-gonic/gin"
	"rtsp-stream-viewer/internal/rtspurl"
)

func newRouter(s *Server) http.Handler {
	router := gin.New()
	router.Use(gin.Recovery())
	router.GET("/health", func(c *gin.Context) {
		if !s.Ready() {
			c.JSON(http.StatusServiceUnavailable, gin.H{"status": "unhealthy"})
			return
		}
		c.JSON(http.StatusOK, gin.H{"status": "ok"})
	})
	router.GET("/ws", s.watchStream)
	return router
}

func (s *Server) watchStream(c *gin.Context) {
	if !s.rateLimit.allow(c.Request.RemoteAddr) {
		c.Header("Retry-After", "60")
		c.JSON(http.StatusTooManyRequests, gin.H{"error": "too many connection requests"})
		return
	}
	if !originAllowed(c.GetHeader("Origin"), s.config.AllowedOrigins) {
		c.JSON(http.StatusForbidden, gin.H{"error": "origin is not allowed"})
		return
	}
	if err := rtspurl.Validate(c.Request.Context(), c.Query("url"), s.config.AllowedCameraCIDRs, s.config.RTSPConnectTimeout); err != nil {
		if errors.Is(err, rtspurl.ErrForbidden) {
			c.JSON(http.StatusForbidden, gin.H{"error": "RTSP destination is not allowed"})
			return
		}
		c.JSON(http.StatusBadRequest, gin.H{"error": "a valid RTSP URL is required"})
		return
	}
	c.JSON(http.StatusNotImplemented, gin.H{"error": "stream endpoint is not implemented yet"})
}
