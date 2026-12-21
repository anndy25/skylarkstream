# Gin HTTP API guidelines

Use Gin for HTTP routing and handlers as specified by the project. Keep the HTTP layer responsible for protocol concerns; put stream behavior in the stream service.

## Router and middleware

- Construct the Gin engine in `internal/server/router.go`; register routes and middleware in one discoverable place.
- Use `gin.New()` with explicitly selected middleware, or `gin.Default()` when its standard logger and recovery middleware are appropriate. Do not accidentally register duplicate logging or recovery middleware.
- Configure middleware deliberately: recovery, request logging, and CORS only where needed. Restrict CORS to configured frontend origins; do not combine wildcard origins with credentials.
- Keep route handlers and middleware free of global engine state. Pass services and configuration through constructors or a router dependency struct.

## Handlers and validation

- Handlers should bind and validate HTTP input, call a service, and write an HTTP response. Do not run FFmpeg or implement domain workflows in a handler.
- Use request DTOs with Gin binding/validation tags. Use the appropriate `ShouldBind...` method, return clear client errors for invalid input, and avoid exposing internal error details.
- Validate the RTSP URL's scheme and required components before starting external work. Apply configured destination/egress restrictions where inputs are user-controlled.
- Choose status codes and response formats consistently. Once a WebSocket upgrade succeeds, HTTP status codes can no longer communicate later stream errors; use the documented WebSocket close/error behavior.
- Use `c.Request.Context()` for request-scoped work. Do not retain `*gin.Context` after the handler returns or pass it to background goroutines; copy only data needed by asynchronous work.

## Errors and security

- Centralize error-to-HTTP mapping when multiple handlers need the same policy; otherwise keep a small mapping near the handler.
- Log server-side details with a request or stream identifier, but return safe client-facing messages. Never log RTSP credentials or full credential-bearing URLs.
- Apply request/stream limits and timeouts at the boundary. Do not accept unbounded request bodies or arbitrary untrusted destinations.
- Keep WebSocket origin checks explicit and aligned with configured frontend origins. Do not use an allow-all origin check in production.
