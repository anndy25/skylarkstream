import { Maximize2, Pause, Trash2, Video } from 'lucide-react'

import { Button } from '@/components/ui/button'
import type { StreamCardProps } from '@/features/streams/types'
import { safeDisplayURL } from '@/features/streams/components/StreamGrid/components/StreamCard/utils'
import { cn } from '@/lib/utils'

export function StreamCard({ stream, index, className, isFocused = false, onOpen, onRemove }: StreamCardProps) {
  return (
    <article className={cn('flex min-h-[250px] min-w-0 flex-col overflow-hidden rounded-xl border border-zinc-800 bg-[#141416] md:min-h-[210px]', isFocused && 'min-h-[min(68vh,620px)] sm:min-h-[min(70vh,760px)]', className)}>
      <div className="relative grid min-h-0 flex-1 place-items-center overflow-hidden bg-[#060607]" aria-label={`${stream.name} preview`}>
        <div className="flex flex-col items-center gap-[9px] text-xs text-zinc-500">
          <div className="grid size-12 place-items-center rounded-[14px] border border-zinc-800 bg-[#101012] text-zinc-500" aria-hidden="true">
            <Video size={25} strokeWidth={1.5} />
          </div>
          <span>Ready to connect</span>
          <small className="text-[10px] text-zinc-600">Live playback is not connected yet</small>
        </div>
        <div className="absolute left-3 top-3 rounded border border-zinc-800 bg-black/70 px-1.5 py-1 font-mono text-[9px] tracking-wider text-zinc-500">CAM {String(index + 1).padStart(2, '0')}</div>
      </div>

      <footer className="flex min-h-[63px] items-center justify-between gap-3 border-t border-zinc-800 px-3 py-[9px]">
        <div className="min-w-0 flex-1">
          <div className="flex min-w-0 items-center gap-[7px]">
            <h2 className="m-0 max-w-[42vw] truncate text-xs font-semibold text-zinc-200 sm:max-w-[240px]" title={stream.name}>{stream.name}</h2>
            <span className="text-zinc-600" aria-hidden="true">·</span>
            <span className="inline-flex shrink-0 items-center gap-[5px] text-[10px] text-zinc-400"><span className="size-1.5 rounded-full bg-zinc-500" />Ready</span>
          </div>
          <p className="mb-0 mt-[5px] truncate font-mono text-[9px] text-zinc-500" title={safeDisplayURL(stream.rtspUrl)}>
            {safeDisplayURL(stream.rtspUrl)}
          </p>
        </div>
        <div className="flex shrink-0 items-center gap-0.5" aria-label={`${stream.name} controls`}>
          <Button
            className="!size-[30px] !rounded-md !text-zinc-600 disabled:opacity-65"
            variant="ghost"
            size="icon"
            type="button"
            disabled
            aria-label={`Pause ${stream.name} (playback unavailable)`}
            title="Playback will be available in the next implementation phase"
          >
            <Pause size={15} />
          </Button>
          <Button
            className="!size-[30px] !rounded-md !text-zinc-400 hover:!bg-zinc-800 hover:!text-zinc-100"
            variant="ghost"
            size="icon"
            type="button"
            onClick={() => onOpen(stream.id)}
            aria-label={`Open ${stream.name}`}
            title="Open stream"
          >
            <Maximize2 size={15} />
          </Button>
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
  )
}

