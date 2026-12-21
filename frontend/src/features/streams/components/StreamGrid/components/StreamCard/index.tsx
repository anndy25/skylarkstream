import {
  AlertCircle,
  Maximize2,
  Pause,
  Play,
  RefreshCw,
  Trash2,
  Video,
} from "lucide-react";

import { Button } from "@/components/ui/button";
import type { StreamCardProps } from "./types";
import { useStreamRuntime } from "./hooks/useStreamRuntime";
import { getStatusDotClassName, getStatusLabel, safeDisplayURL } from "./utils";
import { cn } from "@/lib/utils";

export function StreamCard({
  stream,
  index,
  className,
  isFocused = false,
  onOpen,
  onRemove,
}: StreamCardProps) {
  const { videoRef, runtime, retry, togglePause } = useStreamRuntime(stream);
  const statusLabel =
    runtime.isPaused && runtime.status === "live"
      ? "Paused"
      : getStatusLabel(runtime.status);

  return (
    <article
      className={cn(
        "flex min-h-[250px] min-w-0 flex-col overflow-hidden rounded-xl border border-zinc-800 bg-[#141416] md:min-h-[210px]",
        runtime.status === "live" && "cursor-pointer",
        isFocused && "h-full min-h-0 rounded-none border-0",
        className,
      )}
      onClick={(event) => {
        if (runtime.status !== "live") return;
        if (
          event.target instanceof Element &&
          event.target.closest("button, a, input, select, textarea")
        )
          return;
        togglePause();
      }}
    >
      <div
        className="relative grid min-h-0 flex-1 place-items-center overflow-hidden bg-[#060607]"
        aria-label={`${stream.name} preview`}
      >
        <video
          ref={videoRef}
          className="absolute inset-0 object-contain bg-black size-full"
          autoPlay
          muted
          playsInline
          aria-label={`${stream.name} live video`}
        />
        {runtime.status === "live" && runtime.isPaused && (
          <button
            className="absolute inset-0 z-10 grid cursor-pointer place-items-center bg-black/35 text-zinc-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-blue-500"
            type="button"
            onClick={togglePause}
            aria-label={`Resume ${stream.name}`}
          >
            <span className="flex flex-col items-center gap-2 rounded-lg bg-black/75 px-5 py-4 text-xs text-zinc-200">
              <Play size={24} />
              <span>Paused · click to resume</span>
            </span>
          </button>
        )}
        {runtime.status !== "live" && (
          <div
            className="relative z-10 flex flex-col items-center gap-2 px-5 py-4 text-xs text-center rounded-lg bg-black/75 text-zinc-300"
            role={runtime.status === "error" ? "alert" : "status"}
          >
            {runtime.status === "error" ? (
              <AlertCircle size={22} className="text-red-400" />
            ) : runtime.status === "reconnecting" ? (
              <RefreshCw size={22} className="animate-spin text-amber-400" />
            ) : (
              <Video size={22} className="text-zinc-500" />
            )}
            <span>{statusLabel}</span>
            {runtime.errorMessage && (
              <span className="max-w-[260px] text-[10px] text-zinc-400">
                {runtime.errorMessage}
              </span>
            )}
            {runtime.status === "error" && (
              <Button
                className="mt-1 h-8 text-[10px]"
                variant="secondary"
                size="sm"
                type="button"
                onClick={retry}
              >
                <RefreshCw size={13} /> Retry
              </Button>
            )}
          </div>
        )}
        <div className="absolute left-3 top-3 rounded border border-zinc-800 bg-black/70 px-1.5 py-1 font-mono text-[9px] tracking-wider text-zinc-500">
          CAM {String(index + 1).padStart(2, "0")}
        </div>
      </div>

      <footer className="flex min-h-[63px] items-center justify-between gap-3 border-t border-zinc-800 px-3 py-[9px]">
        <div className="flex-1 min-w-0">
          <div className="flex min-w-0 items-center gap-[7px]">
            <h2
              className="m-0 max-w-[42vw] truncate text-xs font-semibold text-zinc-200 sm:max-w-[240px]"
              title={stream.name}
            >
              {stream.name}
            </h2>
            <span className="text-zinc-600" aria-hidden="true">
              ·
            </span>
            <span className="inline-flex shrink-0 items-center gap-[5px] text-[10px] text-zinc-400">
              <span
                className={cn(
                  "size-1.5 rounded-full",
                  getStatusDotClassName(runtime.status, runtime.isPaused),
                )}
              />
              {statusLabel}
            </span>
          </div>
          <p
            className="mb-0 mt-[5px] truncate font-mono text-[9px] text-zinc-500"
            title={safeDisplayURL(stream.rtspUrl)}
          >
            {safeDisplayURL(stream.rtspUrl)}
          </p>
        </div>
        <div
          className="flex shrink-0 items-center gap-0.5"
          aria-label={`${stream.name} controls`}
        >
          <Button
            className="!size-[30px] !rounded-md !text-zinc-600 disabled:opacity-65"
            variant="ghost"
            size="icon"
            type="button"
            disabled={runtime.status !== "live"}
            onClick={togglePause}
            aria-label={`${runtime.isPaused ? "Resume" : "Pause"} ${stream.name}`}
            title={runtime.isPaused ? "Resume playback" : "Pause playback"}
          >
            {runtime.isPaused ? <Play size={15} /> : <Pause size={15} />}
          </Button>
          {!isFocused && (
            <Button
              className="!h-[30px] !w-auto !min-w-[30px] !rounded-md !px-2 !text-zinc-400 hover:!bg-zinc-800 hover:!text-zinc-100"
              variant="ghost"
              size="icon"
              type="button"
              onClick={() => onOpen(stream.id)}
              aria-label={`Open ${stream.name}`}
              title="Open stream"
            >
              <Maximize2 size={15} />{" "}
              <span className="hidden sm:inline">Open</span>
            </Button>
          )}
          <Button
            className="!size-[30px] !rounded-md !text-zinc-400 hover:!bg-red-500/10 hover:!text-red-400"
            variant="ghost"
            size="icon"
            type="button"
            onClick={() => onRemove(stream.id)}
            aria-label={`Remove ${stream.name}`}
            title="Remove stream"
          >
            <Trash2 size={15} />
          </Button>
        </div>
      </footer>
    </article>
  );
}
