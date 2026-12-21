# Go dependency guidance

Check `backend/go.mod` and `backend/go.sum` before adding packages. The current module declares Go `1.25.0`; its module path is `rtsp-stream-viewer`. The backend currently has no Go source.

## Current state

- Gin `github.com/gin-gonic/gin` `v1.12.0` is present in `go.mod` as an indirect dependency. When backend code imports it directly, run `go mod tidy` so Go records the direct dependency correctly.
- The task describes Gorilla WebSocket, but `github.com/gorilla/websocket` is not currently present in `go.mod` or `go.sum`. Add it only when implementing the required WebSocket endpoint, using an approved version and Go tooling.
- No database is required by the current task. Do not add a driver, ORM, or persistence layer without a requirement.

## Recommended tools and dependencies

| Need | Recommendation | Purpose |
| --- | --- | --- |
| HTTP routing | `github.com/gin-gonic/gin` | Routing, middleware, request binding, and HTTP handlers. |
| WebSocket transport | `github.com/gorilla/websocket` | WebSocket upgrade and binary message transport required by the task description. |
| Stream process | Go standard library `os/exec` and `context` | Start FFmpeg with explicit arguments and cancel/clean up the process; FFmpeg itself is an external runtime executable, not a Go module. |
| Logging | Standard library `log/slog` | Structured logging without another logging dependency. |
| Configuration | Standard library `os` and `strconv` | Read and validate environment configuration; a dotenv library is not required for production configuration. |
| Tests | Standard library `testing` and `net/http/httptest` | Unit and HTTP handler tests. |
| CORS, if required | `github.com/gin-contrib/cors` | Configurable CORS middleware for a separately hosted frontend. It is not currently present; add only if browser deployment requires it. |

Gin already brings request validation support through its binding stack; do not add another validation package without a specific need. Prefer the standard library unless a dependency provides a concrete capability the project needs.

## Dependency changes

- Do not edit `go.sum` by hand. Add or remove dependencies with Go tooling, then review both module files.
- After imports or dependency changes, run `go mod tidy` and inspect the resulting diff.
- Keep versions compatible with the module's Go version and avoid dependencies that duplicate standard-library or Gin functionality.
