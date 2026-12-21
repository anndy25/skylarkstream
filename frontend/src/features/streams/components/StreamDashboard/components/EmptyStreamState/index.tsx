import { Plus, Video } from "lucide-react";

import { Button } from "@/components/ui/button";
import type { EmptyStreamStateProps } from "./types";

export function EmptyStreamState({ onAdd }: EmptyStreamStateProps) {
  return (
    <section
      className="m-auto flex min-h-[min(62vh,540px)] w-full max-w-[620px] flex-col items-center justify-center rounded-xl border border-dashed border-zinc-700 bg-[#111113] p-8 text-center"
      aria-labelledby="empty-title"
    >
      <div
        className="mb-[17px] grid size-[62px] place-items-center rounded-[18px] border border-zinc-800 bg-[#171719] text-zinc-500"
        aria-hidden="true"
      >
        <Video size={30} strokeWidth={1.4} />
      </div>
      <h1
        id="empty-title"
        className="m-0 text-base font-semibold tracking-tight"
      >
        Your camera wall is empty
      </h1>
      <p className="mb-[19px] mt-2 max-w-[340px] text-xs leading-relaxed text-zinc-400">
        Add an RTSP camera to start building your live monitoring grid.
      </p>
      <Button
        className="h-9 rounded-md border border-zinc-100 bg-zinc-100 px-3 text-[11px] font-semibold text-zinc-950 hover:bg-white"
        type="button"
        onClick={onAdd}
      >
        <Plus size={16} /> Add your first stream
      </Button>
    </section>
  );
}
