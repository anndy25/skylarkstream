import type { StreamRecord } from "@/features/streams/types";

export type StreamConnectionStatus =
  | "idle"
  | "queued"
  | "starting"
  | "live"
  | "reconnecting"
  | "error"
  | "offline";

export type StreamRuntimeSnapshot = {
  status: StreamConnectionStatus;
  errorMessage: string | null;
  isPaused: boolean;
};

export type ConnectionCounts = {
  active: number;
  queued: number;
  live: number;
  failed: number;
};

export type MediaUnit = { data: ArrayBuffer; initialization: boolean };

export type StreamMediaHandle = {
  reset: () => boolean;
  append: (data: ArrayBuffer) => void;
  setPaused: (paused: boolean) => void;
  dispose: () => void;
};

export type StreamEntry = {
  stream: StreamRecord;
  video: HTMLVideoElement | null;
  status: StreamRuntimeSnapshot;
  generation: number;
  socket: WebSocket | null;
  mediaSession: StreamMediaHandle | null;
  retryTimer: ReturnType<typeof setTimeout> | null;
  retryAttempts: number;
  terminalFailure: boolean;
};
