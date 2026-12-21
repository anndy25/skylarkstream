import { STREAM_STATUS_DOT_CLASSES, STREAM_STATUS_LABELS } from "./constants";
import type { StreamConnectionStatus } from "@/features/streams/services/streamConnectionTypes";

export function safeDisplayURL(raw: string): string {
  try {
    const url = new URL(raw);
    const host = url.port ? `${url.hostname}:${url.port}` : url.hostname;
    return `${url.protocol}//${host}${url.pathname}`;
  } catch {
    return "RTSP camera";
  }
}

export function getStatusLabel(status: StreamConnectionStatus): string {
  return STREAM_STATUS_LABELS[status];
}

export function getStatusDotClassName(
  status: StreamConnectionStatus,
  isPaused = false,
): string {
  return isPaused && status === "live"
    ? "bg-amber-400"
    : STREAM_STATUS_DOT_CLASSES[status];
}
