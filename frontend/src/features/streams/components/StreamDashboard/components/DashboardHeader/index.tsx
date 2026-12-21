import { ArrowLeft, Plus, Video } from "lucide-react";

import { Button } from "@/components/ui/button";
import type { DashboardHeaderProps } from "./types";

export function DashboardHeader({
  focusedStream,
  streamCount,
  liveCount,
  activeCount,
  onBack,
  onAdd,
}: DashboardHeaderProps) {
  return (
    <header className="sticky top-0 z-20 flex h-16 shrink-0 items-center justify-between gap-6 border-b border-zinc-800 bg-[#111113]/95 px-3 backdrop-blur-xl sm:px-6 lg:px-[30px]">
      <div className="flex min-w-0 items-center gap-3">
        {focusedStream ? (
          <button
            className="inline-flex items-center gap-2 rounded-md py-2 text-xs text-zinc-300 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
            type="button"
            onClick={onBack}
          >
            <ArrowLeft size={16} /> <span>Back to grid</span>
          </button>
        ) : (
          <>
            <div
              className="grid size-[30px] place-items-center rounded-lg bg-zinc-100 text-zinc-950"
              aria-hidden="true"
            >
              <Video size={17} />
            </div>
            <span className="whitespace-nowrap text-sm font-semibold tracking-tight">
              Skylark <span className="font-normal text-zinc-400">Stream</span>
            </span>
          </>
        )}
        {focusedStream && (
          <span className="max-w-[34vw] truncate text-[13px] text-zinc-400 sm:max-w-[360px]">
            {focusedStream.name}
          </span>
        )}
      </div>

      <div className="flex items-center gap-2.5 sm:gap-6">
        <div
          className="hidden items-center gap-2 font-mono text-[11px] text-zinc-400 sm:flex"
          aria-live="polite"
        >
          <span className="size-[7px] rounded-full bg-zinc-600" />
          <span title={`${activeCount} active connections`}>
            <strong className="font-medium text-zinc-300">{liveCount}</strong>{" "}
            of {streamCount} live
          </span>
        </div>
        <Button
          className="h-[34px] rounded-md border border-zinc-100 bg-zinc-100 px-3 text-[11px] font-semibold text-zinc-950 hover:bg-white"
          type="button"
          onClick={onAdd}
        >
          <Plus size={16} strokeWidth={2.2} /> <span>Add Stream</span>
        </Button>
      </div>
    </header>
  );
}
