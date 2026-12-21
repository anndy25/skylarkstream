import type { StreamConnectionStatus } from "@/features/streams/services/streamConnectionTypes";

export const STREAM_STATUS_LABELS: Record<StreamConnectionStatus, string> = {
  idle: "Ready",
  queued: "Waiting for a stream slot",
  starting: "Connecting",
  live: "Live",
  reconnecting: "Reconnecting",
  error: "Error",
  offline: "Offline",
};

export const STREAM_STATUS_DOT_CLASSES: Record<StreamConnectionStatus, string> =
  {
    idle: "bg-zinc-500",
    queued: "bg-amber-400",
    starting: "animate-pulse bg-blue-400",
    live: "bg-emerald-400",
    reconnecting: "animate-pulse bg-amber-400",
    error: "bg-red-400",
    offline: "bg-zinc-600",
  };
