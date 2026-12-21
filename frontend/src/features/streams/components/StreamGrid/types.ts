import type { StreamRecord } from "@/features/streams/types";

export type StreamGridProps = {
  streams: StreamRecord[];
  focusedStreamId?: string | null;
  onOpen: (id: string) => void;
  onRemove: (id: string) => void;
};
