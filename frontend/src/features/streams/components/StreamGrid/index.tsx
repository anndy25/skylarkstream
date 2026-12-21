import { STREAM_GRID_LAYOUT_CLASSES } from "./constants";
import type { StreamGridProps } from "./types";
import { getStreamGridItemClassName, getStreamGridLayout } from "./utils";
import { StreamCard } from "./components/StreamCard";
import { cn } from "@/lib/utils";

export function StreamGrid({
  streams,
  focusedStreamId,
  onOpen,
  onRemove,
}: StreamGridProps) {
  const layout = getStreamGridLayout(streams.length, Boolean(focusedStreamId));

  return (
    <section
      className={cn(
        "grid min-h-0 w-full flex-1 content-stretch gap-3.5",
        STREAM_GRID_LAYOUT_CLASSES[layout],
      )}
      aria-label={focusedStreamId ? "Selected camera" : "Cameras on this page"}
    >
      {streams.map((stream, index) => (
        <StreamCard
          key={stream.id}
          stream={stream}
          index={index}
          className={getStreamGridItemClassName(layout, index)}
          isFocused={stream.id === focusedStreamId}
          onOpen={onOpen}
          onRemove={onRemove}
        />
      ))}
    </section>
  );
}
