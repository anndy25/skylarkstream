---
name: go-gin-backend
description: Build and maintain this repository's Go backend with Gin. Use for HTTP APIs, WebSocket streaming, FFmpeg integration, backend structure, and Go testing.
---

# Go backend development

Follow `docs/TASK.md` and the existing module configuration. The backend currently has module files but no Go source, so treat the references as the agreed starting conventions—not as evidence that the suggested files already exist. Do not add dependencies or scaffold unused layers without a feature need.

For feature behavior, consult [docs/TASK.md](../../../docs/TASK.md). Use [REQUIREMENTS.md](../../../docs/REQUIREMENTS.md), [IMPLEMENTATION_PLAN.md](../../../docs/IMPLEMENTATION_PLAN.md), and any architecture document when they exist and contain relevant guidance; do not infer requirements from empty or missing documents.

## Load only relevant references

- To locate or create backend files and understand each file's responsibility, read [project-structure.md](references/project-structure.md).
- For Go naming and coding conventions, read [go-style.md](references/go-style.md).
- For Gin routes, handlers, middleware, and HTTP behavior, read [gin-http.md](references/gin-http.md).
- For installed and recommended packages, read [dependencies.md](references/dependencies.md).
- For RTSP, FFmpeg process, and WebSocket lifecycle work, read [streaming.md](references/streaming.md).

For a narrow change, load only its matching reference; use multiple references only when the change crosses those boundaries.

## Project-specific priorities

1. Keep handlers thin and separate HTTP transport, stream orchestration, and FFmpeg process management.
2. Preserve the WebSocket-based media delivery described in `docs/TASK.md`; do not substitute HLS or invent an endpoint without an approved requirement.
3. Use explicit error handling, context cancellation, and cleanup for every stream and subprocess.
4. Update `go.mod` and `go.sum` through Go tooling when a dependency is actually required.
5. Run the smallest relevant Go checks and report what was or was not verified.
