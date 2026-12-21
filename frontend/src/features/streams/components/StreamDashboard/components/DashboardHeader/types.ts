import type { StreamRecord } from "@/features/streams/types";

export type DashboardHeaderProps = {
  focusedStream: StreamRecord | null;
  streamCount: number;
  liveCount: number;
  activeCount: number;
  onBack: () => void;
  onAdd: () => void;
};
