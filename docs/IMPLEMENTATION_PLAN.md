# Frontend Implementation Plan — Skylark Stream

## 1. Goal and scope

Build the React frontend described in [`UI_DOCUMENTATION.md`](UI/UI_DOCUMENTATION.md) and connect it to the backend contract in [`BACKEND_IMPLEMENTATION.md`](BACKEND_IMPLEMENTATION.md). The page remains a browser-only stream library: stream details persist in localStorage, while WebSocket, MediaSource, SourceBuffer, playback, and connection status are runtime state only.

The browser opens one WebSocket per active stream card using the existing `GET /ws?url=<encoded-rtsp-url>` contract. It handles text control messages shaped as `{"type":"state","state":"starting|live|reconnecting|error"}` and binary messages containing one complete fMP4 initialization segment or media fragment. It must not connect directly to RTSP URLs or introduce a new backend API.

### Existing project constraints

- Use React 19, TypeScript, Vite, Tailwind, the existing Radix UI primitives, Formik/Yup where form complexity warrants them, Zustand 5, and TanStack React Query only for server state. Zustand, `persist`, and `immer` are already installed.
- Follow `.agents/skills/frontend/`: use the `@` import alias, keep feature code together, keep services out of JSX, select small Zustand slices, and avoid adding dependencies or generic abstractions without a concrete need.
- Preserve the UI layout and behaviors in [`UI_DOCUMENTATION.md`](UI/UI_DOCUMENTATION.md), including six cards per page, add/remove, single-stream view, pagination, pause, and visible stream state labels.
- Do not persist live connection state or media data. The backend remains authoritative for RTSP validation, destination policy, capacity, retries, and stream lifecycle.

## 2. Recommended runtime limits

There is no standards-backed number of video elements that every browser/device can play simultaneously. W3C guidance calls out hardware decoder constraints, and MDN describes `MediaCapabilities.decodingInfo()` as a per-media-configuration support/smoothness/power-efficiency signal rather than an aggregate concurrency guarantee. [W3C Web Media API snapshot](https://www.w3.org/2020/12/webmediaapi.html) · [MDN Media Capabilities API](https://developer.mozilla.org/en-US/docs/Web/API/Media_Capabilities_API) · [MDN `decodingInfo()`](https://developer.mozilla.org/en-US/docs/Web/API/MediaCapabilities/decodingInfo)

Start with **four active playback connections per browser tab** as a conservative product default. Keep a hard configurable ceiling of **six**, matching the maximum number of cards on one UI page. Streams beyond the active limit on the current page remain queued and show a clear waiting state; they do not open a WebSocket. No stream on another page may be queued or connected. Raise the default to six only after testing the supported device/browser matrix with actual stream resolutions, frame rates, and bitrates. The limit is a product policy, not a promise that every device can smoothly decode four streams.

Before enabling playback, use `MediaSource.isTypeSupported()` and, when the backend's codec/resolution/bitrate metadata is available, `navigator.mediaCapabilities.decodingInfo()` as compatibility and capability hints. Neither should be treated as proof that several simultaneous decoders will perform well. Measure the whole page under load.

## 3. Target feature structure

Create files as each phase needs them; do not scaffold empty directories. Keep the stream feature together and use the existing `@` alias.

```text
frontend/src/
├── App.tsx
├── features/streams/
│   ├── components/       # Dashboard, stream grid/card, player, add form, pagination
│   ├── hooks/            # Focused playback and pagination hooks when useful
│   ├── schemas/          # RTSP form schema if it is kept separate
│   ├── services/         # WebSocket URL/protocol helpers; no JSX
│   ├── types.ts          # Persisted stream and runtime status types
│   └── constants.ts      # Page size, storage version, active limit
├── stores/streams/       # Persisted stream library and small UI selections
└── lib/                  # Existing shared helpers
```

Use a small feature-local connection coordinator for WebSocket and MSE ownership. It is not a second source of truth for persisted stream data; it owns imperative browser resources and publishes a small runtime projection to Zustand/React.

## 4. Step-by-step phases

### Phase 1 — Define types and the browser persistence boundary

1. Define a serializable `StreamRecord`: stable ID, display label, RTSP URL, and creation timestamp. Keep pause preference only if it is useful after reload; never persist `WebSocket`, `MediaSource`, `SourceBuffer`, object URLs, connection status, errors, or queued media.
2. Add one focused Zustand stream store with `persist` and a stable versioned key such as `skylark-streams-v1`. Persist only the stream library and any deliberately durable UI preferences with `partialize`.
3. Add store actions for add, remove, rename if needed, and pagination clamping. Prepend new streams and return to page 1 as the UI specification requires.
4. Add a migration/validation path for malformed or older localStorage data. If JSON is corrupted or a record is invalid, recover safely, show a useful message where appropriate, and do not prevent the app from rendering.
5. Treat localStorage as scoped to the browser profile and origin. There is no account identity in the current requirements, so do not imply cross-device sync. If URLs contain camera credentials, they are readable by JavaScript on this origin; never log them, put them in analytics, or show them in error text.

**Done when:** reload restores stream records and labels, runtime resources are not serialized, and add/remove updates survive reload.

### Phase 2 — Build the UI shell and page-derived stream set

1. Replace the Vite starter in `App.tsx` with the app shell and the documented header, live counter, grid/single view, empty state, add dialog, and pagination.
2. Derive the current page's six stream IDs from the persisted stream list and page index. Keep this as a selector/derived value, not duplicated store state.
3. Clamp the current page after removal or restoration if the saved list has shrunk. Adding a stream prepends it and selects page 1.
4. Keep the selected stream card and its existing session when entering single-stream view. Close other stream connections while they are hidden; returning to the grid reconciles and reconnects only the current page.
5. Keep off-page records visible through pagination metadata, but do not mount active player resources for off-page cards.

**Navigation suspension rule:** “Pause” in the card controls is playback-only and keeps that card's socket open, as specified by the backend/UI contract. Hiding a camera by changing page or entering single-stream view is different: close its WebSocket, dispose its MSE resources, and clear retry timers. Keep the stream record in localStorage so it can resume when visible again. Do not leave hidden cameras connected merely to preserve their video frame.

**Done when:** all documented layouts and navigation work with local sample records, and page changes do not render hidden-page players.

### Phase 3 — Implement one player against the existing backend protocol

1. Add a focused player component/hook that creates one WebSocket and one `MediaSource` per active card. Set `binaryType = "arraybuffer"`.
2. Parse text messages as the documented state JSON. Map `starting`, `live`, `reconnecting`, and `error` to explicit accessible labels/overlays; never render raw server internals.
3. Process binary messages in order. Create the SourceBuffer only after checking support, append the initialization segment before media fragments, and serialize `appendBuffer()` operations until `updateend`.
4. Bound the browser-side append backlog. Keep only a short live window and remove old buffered ranges when safe. Handle `QuotaExceededError`, `SourceBuffer` errors, unsupported MIME/codecs, and unexpected binary data without unbounded arrays or silent failure.
5. Coordinate the exact `SourceBuffer` MIME/codec string with the backend. The backend plan guarantees browser-compatible H.264 fMP4 but currently does not define a codec metadata/control message. Before wiring real playback, either document a codec string that the backend guarantees or extend the backend state contract to provide the actual MIME/codec; do not guess a high-profile H.264 string.
6. On cleanup, close the socket, remove listeners, abort/clear SourceBuffer work where possible, detach the media source, revoke the object URL, and clear timers. Cleanup must be safe when called more than once or after a late WebSocket event.

**Done when:** one real RTSP stream plays through MSE with correct init/media ordering and all resources are released after removal or unmount.

### Phase 4 — Centralize connection ownership and reconcile pagination

1. Add a connection coordinator that owns a map keyed by stream ID. Each entry owns the WebSocket, player/MSE handle, retry timer, and a generation token so stale callbacks from a closed/replaced connection cannot update current UI state.
2. Define a single `desiredStreamIds` set: in grid mode it contains only current-page IDs; in single view it contains only the selected stream ID. No off-page stream may be opened or queued.
3. On a page/view change, first close the previous page's sockets and dispose its MSE resources (or close all non-selected sockets when entering single view). Then open connections for the new desired set. Reuse an entry only if that same stream remains desired; never create duplicate sockets from card effects.
4. Enforce `MAX_ACTIVE_STREAMS=4` by default and an absolute configurable maximum of six. Count connecting, starting, live, and reconnecting sockets as active until their `close` event. Queued records have no WebSocket and do not count as active.
5. When a current-page stream slot opens, start the next desired queued stream in stable page order. Cancel queued work immediately when the user leaves that page. Show a clear “Waiting for a stream slot” state for current-page cards that are queued.
6. Derive active count and queued count from the coordinator's runtime snapshot. Do not persist these values. Avoid subscribing every card to the entire Zustand store; use selectors or `useShallow` for grouped selections.

**Done when:** switching pages closes old-page sockets and starts only new-page sockets, active count never exceeds the cap, and rapid page changes cannot resurrect stale streams.

### Phase 5 — Restore and reconnect on browser/network return

1. Wait for Zustand persistence hydration before the first connection reconciliation. Render a hydration-safe state so an empty initial render does not erase or race restored records.
2. On initial hydration, connect only the desired set for the current view (normally page 1). Do not open sockets for saved records on other pages. Treat hidden page streams as suspended: no WebSocket, MediaSource, SourceBuffer, object URL, or retry timer remains allocated for them.
3. Listen for browser `offline` and `online` events. On `offline`, close or mark current active sessions offline and clear retry timers. On `online`, reconcile only the current desired set against the restored store.
4. Treat WebSocket close/error events as runtime failures and use bounded exponential backoff with jitter for automatic reconnects. Reconnect only streams that are still desired; a removed or off-page stream must never be retried.
5. Keep explicit Retry behavior available for terminal errors. Retry creates a fresh session through the same coordinator and respects the concurrency cap.
6. Preserve the backend's security boundary: URL syntax checks in the form are for usability only; backend URL, origin, and egress checks remain authoritative.

**Done when:** returning to the same browser profile restores records, reconnects the current page after network recovery, and never floods the backend with all persisted pages at once.

### Phase 6 — Add/remove, pause, and user-visible states

1. Implement the add-stream dialog with required RTSP URL validation and optional label derivation from the final path segment. Keep backend validation errors generic and credential-safe.
2. On add, persist immediately, select page 1, then let the coordinator open the new desired stream subject to the concurrency cap. On remove, close/dispose first, remove the persisted record, and clamp pagination.
3. Implement the card Pause button as frontend playback control; do not add a backend pause message. Keep that visible card's connection open as required by the backend/UI contract. Bound paused buffering and, when resuming after the retained live window, resynchronize playback to the latest complete fragment instead of accumulating an unlimited queue. Do not confuse this control with navigation suspension: page/view changes close hidden connections and release their MSE resources.
4. Map WebSocket and MSE states into the UI's `Live`, `Paused`, `Reconnecting`, `Error`, and queued/waiting labels. Keep visible text so status is not color-only. Disable pause during error/reconnecting as documented.
5. Keep single-view navigation presentation-only for the selected stream; returning to grid must not duplicate its WebSocket.
6. Show total saved streams separately from live/active count so queued and off-page records do not inflate the live number.

**Done when:** UI actions update storage and socket ownership exactly once, with understandable feedback for queued, loading, live, reconnecting, paused, and failed states.

### Phase 7 — Performance and reliability verification

1. Test 1, 2, 4, and 6 simultaneous H.264 MSE streams at representative resolutions, frame rates, and bitrates. Use the lowest supported desktop/laptop and mobile devices, plus supported Chrome/Edge, Firefox, and Safari versions.
2. Record time to first frame, dropped frames, CPU, memory, network throughput, SourceBuffer append backlog, reconnect frequency, and whether the browser reports decoding as smooth/power-efficient. Test while changing pages, switching single/grid view, pausing, and restoring from offline.
3. Keep four as the default if it passes the target baseline. Raise the default to six only if six-stream tests pass on the agreed minimum devices without sustained append backlog, repeated quota errors, or unacceptable dropped frames. If mobile is supported, agree on a lower mobile cap from measurements rather than inferring it from user-agent strings.
4. Test cleanup under rapid mount/unmount, React Strict Mode effect replay, add/remove during connect, page switches during reconnect, offline/online flapping, and malformed storage. Assert no duplicate sockets, timers, object URLs, or listeners remain.
5. Verify that old pages create zero connections, persisted streams survive reload, and only active/desired stream IDs contribute to the active count.

**Concurrency research conclusion:** use four active streams as the initial default and six as the maximum allowed by the current page layout. Browser standards provide no guaranteed universal count; decoder and memory behavior varies by device. `decodingInfo()` is useful per-stream input but cannot promise aggregate six-stream playback. The supported-device benchmark is the release gate for changing the default.

## 5. State ownership

| State | Owner | Persisted? |
|---|---|---|
| Stream ID, label, RTSP URL, creation time | Zustand stream store | Yes, localStorage |
| Current page and selected stream | UI state/store, depending on reuse | Optional; only if desired after reload |
| WebSocket, MediaSource, SourceBuffer, timers | Connection coordinator/player | No |
| Per-stream status and last safe UI error | Runtime projection from coordinator | No |
| Active/queued connection counts | Derived from coordinator | No |
| Backend source validity/capacity | Backend | No |

Avoid persisting connection status as `live`: the page must always reconnect and verify current backend state after reload.

## 6. Acceptance criteria

1. Adding and removing streams persists the serializable stream list in localStorage and survives reload.
2. On startup or `online`, the app connects only the current page's desired streams (or the selected stream in single view); all other pages have zero connections.
3. Page changes dispose old-page sessions, then open only new-page sessions. Active sockets never exceed the configured cap, and the live counter reflects actual runtime state.
4. Single-camera view keeps only the selected camera connected; all other camera sockets, MSE instances, and retry timers are closed. Returning to grid reconnects only the current page's eligible streams.
5. Real WebSocket control messages and complete fMP4 messages drive MSE playback and UI status without changing the backend endpoint/protocol.
6. Card Pause, Retry, Remove, single-view navigation, and pagination match the UI documentation while navigation releases hidden-stream resources correctly.
7. Errors never expose RTSP credentials or raw backend diagnostics. Storage corruption and offline/online transitions recover without losing the app shell.
8. `npm run lint` and `npm run build` pass. Focused automated tests cover store migration, URL/label validation, page derivation, coordinator caps/races, reconnect cleanup, and player teardown once a frontend test runner is introduced.

## 7. Known contract item before real player implementation

The backend sends fMP4 binary messages but the current documented state message does not include an explicit MIME/codec description. The frontend cannot safely assume every H.264 stream uses the same profile string. Phase 3 must resolve this with the backend owner before playback code is finalized. Keep the transport (`/ws`, state text, binary fMP4) unchanged; if metadata is added, it should be a backward-compatible state field or separately documented control message.
