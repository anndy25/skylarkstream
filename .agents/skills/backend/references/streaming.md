# RTSP, FFmpeg, and WebSocket streaming

This project task describes a browser connecting to `GET /ws?url=<encoded-rtsp-url>`, with a backend FFmpeg process forwarding binary media chunks over a WebSocket. Keep changes consistent with the browser's Media Source Extensions (MSE) expectations and the contract in `docs/TASK.md`.

## Responsibilities

- The Gin handler validates request input and upgrades the connection.
- The stream service owns the lifecycle and coordination of one stream session.
- The FFmpeg package constructs arguments and manages the external process.
- Keep connection-level write/read rules in the WebSocket boundary if they are complex enough to justify a package.
- Each active stream has bounded resources and an explicit cancellation/cleanup path. Add a manager only when the application needs to track or limit multiple active sessions.

## Process and cancellation

- Use `exec.CommandContext` with an argument slice; never build a shell command string from user input or invoke a shell to launch FFmpeg.
- Validate the RTSP URL scheme and apply configured host/network restrictions before dialing. Treat user-controlled stream destinations as an SSRF and resource-exhaustion boundary.
- Do not log full RTSP URLs because they may contain credentials. Redact secrets from errors and diagnostics.
- Stream FFmpeg stdout incrementally instead of buffering the whole media stream. Drain stderr concurrently so the child process cannot block on a full pipe.
- Tie process lifetime to the stream session. On WebSocket disconnect, request cancellation, timeout, or process failure, close resources, terminate the process, wait for it, and release goroutines.
- Bound active streams, process duration, output buffering, and per-client work. Define a backpressure policy instead of allowing an unbounded queue to grow.

## WebSocket lifecycle

- Check the request origin against configured allowed origins before upgrading. Do not use an unconditional `CheckOrigin` callback in production.
- With Gorilla WebSocket, allow at most one concurrent writer and one concurrent reader per connection; serialize writes from FFmpeg output, ping, and control paths.
- Use write deadlines, ping/pong handling, and a close handshake. Forward media as binary messages and keep message/chunk boundaries consistent with the frontend's MSE parser.
- Do not keep a Gin context in a goroutine. Extract the request context and required values while the handler owns the session, and ensure session cancellation closes both the socket and subprocess.
- Coordinate the media container/codec flags with the frontend implementation. Do not change to HLS or another transport without updating the project requirement and both ends of the protocol.
