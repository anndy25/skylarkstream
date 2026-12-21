import type { StreamRecord } from "@/features/streams/types";

export type StreamCardProps = {
  stream: StreamRecord;
  index: number;
  className?: string;
  isFocused?: boolean;
  onOpen: (id: string) => void;
  onRemove: (id: string) => void;
};
