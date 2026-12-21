import { Video } from "lucide-react";

export function LoadingState() {
  return (
    <main
      className="flex min-h-screen items-center justify-center bg-[#0a0a0b] font-sans text-zinc-100"
      aria-busy="true"
      aria-label="Loading saved streams"
    >
      <div className="flex items-center gap-3 text-[13px] text-zinc-400">
        <Video size={20} className="text-zinc-300" />
        <span>Loading camera streams…</span>
      </div>
    </main>
  );
}
