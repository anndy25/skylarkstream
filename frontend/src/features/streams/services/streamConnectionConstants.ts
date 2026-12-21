import type { StreamRuntimeSnapshot } from "./streamConnectionTypes";
import { STREAMS_PER_PAGE } from "@/features/streams/constants";

export const EMPTY_STREAM_RUNTIME: StreamRuntimeSnapshot = {
  status: "idle",
  errorMessage: null,
  isPaused: false,
};
export const MAX_APPEND_QUEUE = 8;
export const LIVE_BUFFER_SECONDS = 30;
export const BACKEND_WS_URL =
  import.meta.env.VITE_BACKEND_WS_URL || "ws://localhost:8080";
export const MAX_ALLOWED_ACTIVE_STREAMS = STREAMS_PER_PAGE;

const configuredActiveStreams = Number(import.meta.env.VITE_MAX_ACTIVE_STREAMS);
export const MAX_ACTIVE_STREAMS =
  Number.isInteger(configuredActiveStreams) && configuredActiveStreams > 0
    ? Math.min(configuredActiveStreams, MAX_ALLOWED_ACTIVE_STREAMS)
    : 4;
export const MAX_AUTO_RETRY_ATTEMPTS = 5;
export const RECONNECT_BASE_DELAY_MS = 1_000;
export const RECONNECT_MAX_DELAY_MS = 30_000;
