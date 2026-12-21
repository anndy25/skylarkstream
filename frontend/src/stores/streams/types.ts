import type { StreamDraft, StreamRecord } from "@/features/streams/types";

export type PersistedStreamState = {
  streams: StreamRecord[];
};

export type PersistedStreamPayload = {
  streams?: unknown;
};

export type StreamStore = {
  streams: StreamRecord[];
  currentPage: number;
  isHydrated: boolean;
  hydrationHadError: boolean;
  addStream: (draft: StreamDraft) => StreamRecord | null;
  removeStream: (id: string) => void;
  setCurrentPage: (page: number) => void;
  setHydrationComplete: (hadError?: boolean) => void;
};
