# Go backend structure and file responsibilities

Paths are relative to the repository root. The current `backend/` contains only `go.mod` and `go.sum`; there are no Go packages or source files yet. The structure below is the recommended starting point for the RTSP viewer, not a set of directories to create empty in advance.

## Recommended layout

```text
backend/
├── cmd/
│   └── server/
│       └── main.go
├── internal/
│   ├── config/
│   │   └── config.go
│   ├── server/
│   │   ├── server.go
│   │   ├── router.go
│   │   └── handlers/
│   │       ├── health.go
│   │       └── stream.go
│   ├── stream/
│   │   ├── service.go
│   │   └── session.go
│   └── ffmpeg/
│       └── runner.go
├── go.mod
└── go.sum
```

Add a dedicated package such as `internal/websocket/` only if connection handling is substantial or reused. Add repositories and database packages only if persistence is required; the current task does not specify a database. Avoid `pkg/` unless the module intentionally exposes a reusable public Go API.

## File responsibilities and expected detail

| File | Responsibility and appropriate contents |
| --- | --- |
| `cmd/server/main.go` | Application entry point: load validated config, construct dependencies, start the HTTP server, handle termination signals, and request graceful shutdown. Keep business logic and route definitions out. |
| `internal/config/config.go` | Parse and validate environment-backed settings such as listen address, allowed frontend origins, FFmpeg executable path, and stream limits. Do not put secrets or deployment-specific values in source. |
| `internal/server/server.go` | Build and own `http.Server`, configure timeouts, expose start/shutdown behavior, and wire dependencies. |
| `internal/server/router.go` | Create the Gin engine, register middleware and routes, and connect handlers. Keep this file limited to HTTP composition. |
| `internal/server/handlers/health.go` | Small health/readiness endpoints, if required by deployment. Do not expose internal diagnostics or secrets. |
| `internal/server/handlers/stream.go` | Validate `/ws` input, perform the WebSocket upgrade, invoke the stream service, and translate failures to suitable HTTP responses before upgrade. Keep FFmpeg command construction out. |
| `internal/stream/service.go` | Orchestrate stream startup, cancellation, lifecycle, and forwarding between FFmpeg output and the WebSocket connection. |
| `internal/stream/session.go` | Add only if a stream session needs an explicit lifecycle/state type or manager; own cleanup and cancellation behavior. |
| `internal/ffmpeg/runner.go` | Build argument slices and start/manage the FFmpeg subprocess. Handle stdout/stderr, cancellation, exit status, and cleanup. Never implement shell command strings here. |
| `*_test.go` | Tests belong beside the package they test. Use `testdata/` only for reusable fixtures that are genuinely needed. |

Keep package boundaries small and dependency direction clear: handlers depend on stream interfaces/services; stream orchestration depends on FFmpeg and WebSocket boundaries; low-level packages do not import handlers or Gin.

## When to add files

- Start with only files required by a concrete feature. Do not add placeholder packages, empty interfaces, generic `utils/` or `common/` packages, or a repository layer without a real consumer.
- Add one package for a cohesive responsibility; split files when doing so improves navigation or testing, not to enforce one type per file.
- Keep types private to their package unless another package needs them. Use constructor functions to wire dependencies at the application boundary.
- Place tests beside implementation files and keep test-only helpers in `_test.go` files where possible.
