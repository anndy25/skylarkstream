import { ArrowLeft, Plus, Video } from "lucide-react";

import { Button } from "@/components/ui/button";
import type { DashboardHeaderProps } from "./types";

export function DashboardHeader({
  focusedStream,
  streamCount,
  activeCount,
  failedCount,
  onBack,
  onAdd,
}: DashboardHeaderProps) {
  const totalActiveCount = Math.max(0, streamCount - failedCount);
  return (
    <header className="sticky top-0 z-20 flex h-16 shrink-0 items-center justify-between gap-6 border-b border-zinc-800 bg-[#111113]/95 px-3 backdrop-blur-xl sm:px-6 lg:px-[30px]">
      <div className="flex items-center min-w-0 gap-4">
        {focusedStream ? (
          <button
            className="inline-flex items-center gap-2 py-2 text-xs rounded-md shrink-0 text-zinc-300 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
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
            <span className="text-sm font-semibold tracking-tight whitespace-nowrap">
              Skylark <span className="font-normal text-zinc-400">Stream</span>
            </span>
          </>
        )}
        {focusedStream && (
          <>
            <span
              className="w-px h-6 shrink-0 bg-zinc-800"
              aria-hidden="true"
            />
            <div className="min-w-0">
              <span className="block text-[9px] font-medium uppercase tracking-[0.12em] text-zinc-500">
                Stream
              </span>
              <span className="block max-w-[34vw] truncate text-xs font-medium text-zinc-200 sm:max-w-[360px]">
                {focusedStream.name}
              </span>
            </div>
          </>
        )}
      </div>

      <div className="flex items-center gap-2.5 sm:gap-6">
        <div
          className="flex items-center gap-2 font-mono text-[10px] text-zinc-400 sm:text-[11px]"
          aria-live="polite"
        >
          <span
            className={`size-[7px] rounded-full ${totalActiveCount > 0 ? "bg-emerald-400" : "bg-zinc-600"}`}
          />
          <span
            className={
              totalActiveCount > 0 ? "text-emerald-400" : "text-zinc-400"
            }
            title={`${totalActiveCount} active streams (${activeCount} connected on this page${failedCount > 0 ? `, ${failedCount} failed` : ""})`}
          >
            <strong className="font-medium">{totalActiveCount}</strong> Active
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
