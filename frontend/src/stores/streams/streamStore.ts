import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";

import {
  STREAMS_PER_PAGE,
  STREAM_STORAGE_KEY,
  STREAM_STORAGE_VERSION,
} from "@/features/streams/constants";
import type { StreamRecord } from "@/features/streams/types";
import type {
  PersistedStreamPayload,
  PersistedStreamState,
  StreamStore,
} from "./types";

function isStreamRecord(value: unknown): value is StreamRecord {
  if (typeof value !== "object" || value === null) return false;

  const record = value as Partial<StreamRecord>;
  let hasRTSPAddress = false;
  if (typeof record.rtspUrl === "string") {
    try {
      const parsed = new URL(record.rtspUrl);
      hasRTSPAddress =
        ["rtsp:", "rtsps:"].includes(parsed.protocol) &&
        Boolean(parsed.hostname);
    } catch {
      hasRTSPAddress = false;
    }
  }

  return (
    typeof record.id === "string" &&
    record.id.length > 0 &&
    typeof record.name === "string" &&
    hasRTSPAddress &&
    typeof record.createdAt === "string"
  );
}

function readPersistedStreams(value: unknown): StreamRecord[] {
  if (typeof value !== "object" || value === null || !("streams" in value))
    return [];

  const streams = (value as PersistedStreamPayload).streams;
  if (!Array.isArray(streams)) return [];

  const seen = new Set<string>();
  return streams.filter((item): item is StreamRecord => {
    if (!isStreamRecord(item) || seen.has(item.id)) return false;
    seen.add(item.id);
    return true;
  });
}

function createStreamId(): string {
  if (
    typeof crypto !== "undefined" &&
    typeof crypto.randomUUID === "function"
  ) {
    return crypto.randomUUID();
  }

  return `${Date.now()}-${Math.random().toString(36).slice(2)}`;
}

function lastPathSegment(rtspUrl: string): string {
  try {
    const url = new URL(rtspUrl);
    const segment = url.pathname.split("/").filter(Boolean).at(-1);
    if (segment) {
      try {
        return decodeURIComponent(segment).replace(/[-_]+/g, " ");
      } catch {
        return segment.replace(/[-_]+/g, " ");
      }
    }
    return url.hostname;
  } catch {
    return "Untitled stream";
  }
}

function defaultPageFor(streamCount: number, requestedPage: number): number {
  const totalPages = Math.max(1, Math.ceil(streamCount / STREAMS_PER_PAGE));
  return Math.min(Math.max(1, requestedPage), totalPages);
}

let hydrationPromise: Promise<void> | undefined;

export const useStreamStore = create<StreamStore>()(
  persist(
    (set) => ({
      streams: [],
      currentPage: 1,
      isHydrated: false,
      hydrationHadError: false,
      addStream: (draft) => {
        const rtspUrl = draft.rtspUrl.trim();
        const normalizedUrl = rtspUrl.replace(/\/+$/, "").toLowerCase();
        if (
          useStreamStore
            .getState()
            .streams.some(
              (stream) =>
                stream.rtspUrl.replace(/\/+$/, "").toLowerCase() ===
                normalizedUrl,
            )
        )
          return null;
        const name = draft.name?.trim() || lastPathSegment(rtspUrl);
        const stream: StreamRecord = {
          id: createStreamId(),
          name,
          rtspUrl,
          createdAt: new Date().toISOString(),
        };

        set((state) => ({
          streams: [stream, ...state.streams],
          currentPage: 1,
        }));
        return stream;
      },
      removeStream: (id) => {
        set((state) => {
          const streams = state.streams.filter((stream) => stream.id !== id);
          return {
            streams,
            currentPage: defaultPageFor(streams.length, state.currentPage),
          };
        });
      },
      setCurrentPage: (page) => {
        set((state) => ({
          currentPage: defaultPageFor(state.streams.length, page),
        }));
      },
      setHydrationComplete: (hadError = false) =>
        set({ isHydrated: true, hydrationHadError: hadError }),
    }),
    {
      name: STREAM_STORAGE_KEY,
      version: STREAM_STORAGE_VERSION,
      storage: createJSONStorage(() => localStorage),
      skipHydration: true,
      partialize: (state): PersistedStreamState => ({ streams: state.streams }),
      migrate: (persistedState) => ({
        streams: readPersistedStreams(persistedState),
      }),
      merge: (persistedState, currentState) => ({
        ...currentState,
        streams: readPersistedStreams(persistedState),
      }),
      onRehydrateStorage: () => (_state, error) => {
        useStreamStore.getState().setHydrationComplete(Boolean(error));
      },
    },
  ),
);

export function hydrateStreamStore(): Promise<void> {
  if (!hydrationPromise) {
    hydrationPromise = useStreamStore.persist.rehydrate().catch(() => {
      useStreamStore.persist.clearStorage();
      useStreamStore.getState().setHydrationComplete(true);
    });
  }

  return hydrationPromise;
}

export function selectTotalPages(streamCount: number): number {
  return Math.max(1, Math.ceil(streamCount / STREAMS_PER_PAGE));
}

export function selectCurrentPageStreams(
  state: Pick<StreamStore, "streams" | "currentPage">,
): StreamRecord[] {
  const start = (state.currentPage - 1) * STREAMS_PER_PAGE;
  return state.streams.slice(start, start + STREAMS_PER_PAGE);
}
