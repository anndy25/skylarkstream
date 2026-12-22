# RTSP Viewer — Backend Implementation Plan

## 1. Objective and scope

Implement the Go backend required by `docs/TASK.md` and the browser interactions described in `docs/UI/UI_DOCUMENTATION.md`. The backend accepts RTSP URLs from stream cards, runs FFmpeg, and delivers browser-compatible media over WebSockets. It must isolate failures and clean up resources when viewers disconnect.

The UI task uses an in-memory stream list: adding a stream opens a connection, and removing it closes that connection. The backend therefore does not need a camera registration database or REST CRUD API for the requested UI. `GET /ws?url=<encoded-rtsp-url>` is the initial connection contract from the task. `GET /health` is provided for readiness/Compose checks.

To retain the shared-pipeline behavior in this plan, the in-memory manager may reuse one FFmpeg pipeline for viewers that submit the same normalized RTSP URL. A different URL gets its own pipeline. URL credentials must never be logged or returned. If exact-URL sharing proves unsafe or incompatible with the media join behavior, use one pipeline per WebSocket as the task's simpler baseline and record that choice before implementation.

MediaMTX is optional and is not part of the application runtime requirement. For local camera simulation, it may be run as a Compose service, but it must have an explicitly configured path/source. In the default path, FFmpeg reads the supplied RTSP URL directly.

## 2. Technology and dependencies

- Go standard library: `context`, `os/exec`, `net/url`, synchronization, timers, and structured logging with `log/slog`.
- Gin (`github.com/gin-gonic/gin`) for HTTP routing; it is already present in `backend/go.mod` and should be made a direct dependency with Go tooling when used.
- Gorilla WebSocket (`github.com/gorilla/websocket`) for the required WebSocket endpoint; add it when implementing the endpoint.
- FFmpeg as a runtime executable in the backend container. It is not a Go dependency.
- No database, Redis, message broker, or persistence layer for the initial UI scope. Camera cards are client-managed and backend sessions are in-memory.

## 3. Architecture and responsibilities

```text
React stream card
  └─ WebSocket GET /ws?url=...
       └─ Gin handler: validate request, origin, upgrade
            └─ Stream manager/service: acquire or create pipeline; add subscriber
                 └─ FFmpeg process: RTSP → browser-compatible fragmented MP4
                      └─ fragment distributor → bounded per-subscriber queues
                           └─ one WebSocket writer per viewer
```

- **HTTP/WebSocket handler:** request validation, origin checks, WebSocket upgrade, safe error/close messages. It does not own FFmpeg command construction.
- **Stream service/manager:** pipeline lookup and creation, subscriber membership, concurrency limits, retry state, idle timers, and deletion/cancellation coordination.
- **FFmpeg runner:** process arguments, stdout/stderr handling, cancellation, termination, and reaping.
- **Media framing/distributor:** turns stdout into complete fMP4 initialization/media units, caches the initialization segment and a valid join point, and publishes units to subscribers.
- **Subscriber:** one connection, bounded queue, cancellation, heartbeat, and delivery state.

Keep the initial package layout small. Split packages only where responsibilities warrant it; do not scaffold unused auth, persistence, MediaMTX, or service layers.

## 4. API and stream protocol

### Health

`GET /health` returns a small readiness response. Readiness should report unhealthy if the service cannot launch its configured FFmpeg executable, without exposing filesystem details.

### Watch a stream

`GET /ws?url=<encoded-rtsp-url>` upgrades to WebSocket after validating the request. This is the task's frontend contract. The URL must use `rtsp://` or `rtsps://`, include a host, and pass configured destination policy. Do not accept a shell command or arbitrary FFmpeg flags from the client.

Before upgrade, return an appropriate HTTP 4xx response for invalid/missing URL or disallowed origin. After upgrade, report stream state using a documented small JSON control message (`starting`, `live`, `reconnecting`, `error`) and media as binary WebSocket messages. Never include credentials, full RTSP URLs, raw FFmpeg stderr, or internal network details in client errors.

Text control messages use `{"type":"state","state":"starting|live|reconnecting|error"}`. Binary messages contain exactly one complete fMP4 unit: each subscriber first receives the `ftyp` + `moov` initialization segment, followed by complete `moof` + `mdat` media fragments. A new subscriber receives the cached initialization segment and latest keyframe fragment before subsequent media. Arbitrary `Read` boundaries from stdout are not media boundaries. A full subscriber queue closes that WebSocket with retryable close code 1013.

## 5. Step-by-step implementation phases

### Phase 1 — Backend skeleton and configuration

1. Add the server entry point and Gin router with `GET /health` and `GET /ws` route registration.
2. Load and validate environment configuration: listen address, FFmpeg path, allowed frontend origins, RTSP timeout, maximum active pipelines/viewers, queue size, idle timeout, and reconnect policy.
3. Add graceful signal handling and a server shutdown context.
4. Add a backend Dockerfile that installs FFmpeg and runs the Go service as a non-root user where practical. Compose can run the frontend and backend; MediaMTX is only an optional test service.

### Phase 2 — Input validation and security boundary

1. Parse the RTSP URL with `net/url`; require `rtsp` or `rtsps`, a host, and valid port syntax.
2. Apply configured egress rules. Since camera URLs commonly point to private LAN addresses, allow explicitly configured camera networks instead of blocking every private address. Reject loopback, link-local, or metadata destinations unless explicitly permitted by the deployment policy.
3. Bound URL length and request rates; enforce maximum active pipeline and viewer counts.
4. Configure strict WebSocket origin checks from environment settings. Do not use wildcard origins with credentials.
5. Redact user info and sensitive query parameters in logs and errors. Never invoke a shell or concatenate user input into a command string.

### Phase 3 — Single FFmpeg stream session

1. Implement a pipeline runner using `exec.CommandContext` and an argument slice.
2. Select FFmpeg flags for low-latency RTSP input and fragmented MP4 output suitable for the agreed browser/MSE codecs. The current stream-copy profile expects browser-compatible H.264 video and omits audio; incompatible source codecs require a documented transcode profile before they can be supported.
3. Read stdout incrementally and drain stderr concurrently into a bounded, redacted diagnostic path so FFmpeg cannot block on a full pipe.
4. Parse stdout into a valid initialization segment and complete media fragments. Do not forward arbitrary pipe chunks as if each were an independent fragment.
5. Detect startup timeout, no-frame/stalled input, process exit, cancellation, and output errors. Always close pipes, terminate if needed, wait for the child process, and release goroutines.

### Phase 4 — WebSocket playback and UI states

1. Validate origin and URL before upgrading; then create or acquire the stream pipeline and attach a subscriber.
2. Send a `starting` state, then the initialization segment and ordered media fragments as binary frames; send `live` when media is flowing.
3. Translate pipeline failures into `reconnecting` and `error` states without exposing internals. A reconnect/retry is a new or reacquired WebSocket session.
4. Keep pause as frontend playback control: freeze the current frame and leave the WebSocket/pipeline connected. The documented UI disables pause during error/reconnecting. Do not add a server pause command unless the frontend contract is deliberately expanded.
5. The frontend's Remove action closes the stream card's WebSocket. Opening single-stream view keeps the same card/session alive; returning to grid does not create a duplicate session. Add Stream remains available from grid, single view, and empty state.

### Phase 5 — Shared viewers and backpressure

1. When sharing is enabled, key the in-memory pipeline registry by a private normalized identity (for example, a hash of the normalized URL); never use credential-bearing URLs in logs or external IDs.
2. Serialize pipeline creation so simultaneous first viewers cannot start duplicate FFmpeg processes.
3. Give each WebSocket subscriber a bounded queue. One slow viewer must not block the pipeline or other viewers.
4. Do not drop arbitrary fMP4 data. If a subscriber falls behind or its queue fills, disconnect that subscriber with a retryable status. A reconnect receives a fresh initialization segment and a valid fragment boundary.
5. Cache only bounded initialization data and the minimum fragment/keyframe data needed for a safe late join. If FFmpeg output cannot provide a valid late-join point, use per-viewer pipelines rather than corrupting playback.
6. Disconnecting one viewer removes only that subscriber. Keep FFmpeg running while any subscriber remains.

### Phase 6 — Disconnects, idle cleanup, and retry

1. Use one reader and one serialized writer per WebSocket; configure read/write deadlines, ping/pong heartbeat, and clean close handling.
2. On any disconnect, cancel subscriber work, close the socket, remove it from the manager, and release its queue.
3. When the final viewer leaves, mark the pipeline idle and start a configurable timer (30 seconds as an initial value). A new viewer cancels the timer. Timer expiry and reconnect must be synchronized so a newly reused pipeline is not stopped.
4. After the idle timeout, cancel FFmpeg, close pipes, wait/reap the process, and remove the pipeline entry. Do not stop a pipeline with active viewers.
5. On RTSP/FFmpeg failure, notify subscribers, apply bounded exponential backoff while viewers remain, and reinitialize playback after recovery. Do not retry indefinitely for permanent authentication/configuration failures. Reconnect button behavior is driven by frontend reconnecting the WebSocket.

### Phase 7 — Resource lifecycle and shutdown

1. Make pipeline start/stop and subscriber removal idempotent and safe under concurrent calls.
2. On process cancellation, attempt graceful termination, wait for a bounded interval, then force termination and reap the child.
3. On backend shutdown, reject new sessions, close subscribers, cancel all pipelines, wait for workers/processes, and enforce a shutdown deadline.
4. Ensure every queue, timer, pipe, process, and goroutine has an owner and explicit cleanup path.

### Phase 8 — Verification

1. Unit-check URL parsing/redaction, pipeline registry concurrency, idle timer races, and state transitions.
2. Exercise one RTSP feed end-to-end and verify MSE receives a valid init segment and complete fragments.
3. Exercise multiple distinct streams, multiple viewers of the same URL, simultaneous first connects, and one viewer disconnecting while others continue.
4. Exercise invalid URL, unreachable source, invalid credentials, stalled source, FFmpeg startup/crash, slow subscriber, queue saturation, retry, idle timeout/reconnect race, and graceful shutdown.
5. Confirm configured resource limits, no unbounded buffering, no orphan FFmpeg processes, and no credential leakage. Use Go race detection for manager/lifecycle concurrency.

## 6. UI behavior mapping

| UI behavior | Backend responsibility |
|---|---|
| Add stream with RTSP URL and optional label | Label is frontend metadata. Backend validates URL when the card connects. |
| Live counter | Frontend derives total and live counts from cards and their connection states; backend emits state transitions. |
| Live / reconnecting / error | Backend emits status controls; frontend maps them to visible labels and overlays. |
| Play / pause | Frontend freezes/resumes playback; connection stays alive. |
| Retry | Frontend reconnects after an error; backend starts/reacquires the pipeline. |
| Remove card | Frontend closes that WebSocket; backend detaches subscriber and applies idle cleanup. |
| Open / back to grid | Presentation-only. Preserve the card's existing stream connection. |
| Pagination / empty state / grid layouts | Frontend-only; backend serves all stream sessions independently of page visibility unless the frontend explicitly closes off-page cards. |

## 7. Edge cases and expected behavior

| Case | Expected behavior |
|---|---|
| Invalid/missing RTSP URL | Reject before upgrade with a safe client error. |
| FFmpeg fails to start | Clean partial resources and report stream error. |
| RTSP source unreachable or credentials invalid | Bounded retry where appropriate; safe error without URL/credentials. |
| First and second viewers race to connect | At most one shared pipeline starts for the same stream identity. |
| One of several viewers disconnects | Remove only that subscriber. |
| Last viewer disconnects | Start idle timeout; keep pipeline until it expires. |
| Viewer reconnects during idle timeout | Reuse pipeline and cancel pending stop. |
| Idle timeout races with reconnect | Synchronize generation/state checks; never stop a pipeline with new subscribers. |
| Slow viewer or full queue | Disconnect only that viewer; never block other viewers or drop arbitrary media bytes. |
| New viewer joins existing pipeline | Send init segment and a valid media join point; otherwise use a safe restart/per-viewer pipeline. |
| FFmpeg exits or source stalls | Detect, notify, clean up, and recover with bounded backoff if still needed. |
| Codec changes | Restart/reinitialize the media pipeline; report state while the frontend rebuilds MSE. |
| WebSocket goes half-open | Ping/pong and deadlines detect it; subscriber cleanup follows. |
| Stream removed while startup is in progress | Cancel/mark generation so late startup cannot publish an active stale pipeline. |
| Duplicate URL connections | Reuse only under the documented shared-pipeline identity policy. |
| Capacity reached | Reject new stream/viewer cleanly; no unbounded process or queue growth. |
| Backend shuts down | Close sockets, stop and reap all FFmpeg children, release all resources. |
| Camera URL targets private network | Apply configured camera-network policy; do not blanket-block legitimate camera LAN ranges. |

## 8. Configuration and Compose

Initial example configuration (values are tunable):

```env
APP_PORT=8080
APP_ENV=development
FFMPEG_PATH=/usr/bin/ffmpeg
ALLOWED_ORIGINS=http://localhost:5173,https://skylarkstream.aniketmane.in
MAX_ACTIVE_PIPELINES=20
MAX_VIEWERS_PER_PIPELINE=50
SUBSCRIBER_QUEUE_SIZE=64
SUBSCRIBER_QUEUE_BYTES=33554432
PIPELINE_IDLE_TIMEOUT=30s
RTSP_CONNECT_TIMEOUT=15s
FFMPEG_STARTUP_TIMEOUT=20s
FFMPEG_STALL_TIMEOUT=15s
WS_PING_INTERVAL=15s
WS_PONG_TIMEOUT=45s
WS_WRITE_TIMEOUT=10s
FFMPEG_RESTART_MAX_ATTEMPTS=5
```

Compose should define the frontend and backend services, their internal networking, ports, environment configuration, and health checks. The backend image includes FFmpeg. MediaMTX may be added as an optional local test service with its RTSP port available to the backend/test source; keep management APIs private. It is not required to deploy or install MediaMTX on the host.

## 9. Acceptance criteria

1. The documented frontend can open one WebSocket per stream card and play valid browser-compatible media through MSE.
2. Multiple different RTSP streams play concurrently and fail independently.
3. When shared-pipeline mode is enabled, multiple viewers of the same stream use one FFmpeg process and receive valid late-join media.
4. Play/pause, retry, remove, single-view navigation, live/error/reconnecting states, and stream counts work with the documented UI behavior.
5. Disconnects, idle timeout, reconnect races, slow clients, source failure, and shutdown clean up without orphan processes or unbounded memory/goroutines.
6. Credentials and raw internal FFmpeg diagnostics are never exposed to logs or clients.
7. Compose runs the frontend/backend locally; MediaMTX remains optional for test feeds.

## 10. Scope boundary

The current task does not define authentication, durable camera registration, cross-user authorization, or multi-replica coordination. Do not add those as implementation blockers. If the product later requires persistent camera management or multiple backend replicas, revise the API and ownership architecture explicitly; an in-memory manager cannot coordinate pipelines across replicas.
