import type { StreamGridProps } from '@/features/streams/types'
import { StreamCard } from '@/features/streams/components/StreamGrid/components/StreamCard'
import { cn } from '@/lib/utils'

export function StreamGrid({ streams, focusedStreamId, onOpen, onRemove }: StreamGridProps) {
  const layout = focusedStreamId ? 'single' : String(streams.length)
  const layoutClasses: Record<string, string> = {
    single: 'mx-auto min-h-[min(68vh,620px)] w-full max-w-[1320px] grid-cols-1 sm:min-h-[min(70vh,760px)]',
    '1': 'mx-auto w-full max-w-[1320px] grid-cols-1',
    '2': 'mx-auto my-auto w-full max-w-[1320px] grid-cols-1 md:grid-cols-2',
    '3': 'grid-cols-1 md:grid-cols-4 md:grid-rows-[repeat(2,minmax(210px,1fr))]',
    '4': 'grid-cols-1 md:grid-cols-2 md:grid-rows-[repeat(2,minmax(210px,1fr))]',
    '5': 'grid-cols-1 md:grid-cols-2 lg:grid-cols-6 lg:grid-rows-[repeat(2,minmax(210px,1fr))]',
    '6': 'grid-cols-1 md:grid-cols-2 lg:grid-cols-3 lg:grid-rows-[repeat(2,minmax(210px,1fr))]',
  }

  return (
    <section
      className={cn('grid min-h-0 w-full flex-1 content-stretch gap-3.5', layoutClasses[layout] ?? layoutClasses['1'])}
      aria-label={focusedStreamId ? 'Selected camera' : 'Cameras on this page'}
    >
      {streams.map((stream, index) => (
        <StreamCard
          key={stream.id}
          stream={stream}
          index={index}
          className={cn(
            layout === '3' && index < 2 && 'md:col-span-2',
            layout === '3' && index === 2 && 'md:col-start-2 md:col-span-2',
            layout === '5' && index < 3 && 'lg:col-span-2',
            layout === '5' && index === 3 && 'lg:col-start-2 lg:col-span-2',
            layout === '5' && index === 4 && 'lg:col-start-4 lg:col-span-2',
          )}
          isFocused={stream.id === focusedStreamId}
          onOpen={onOpen}
          onRemove={onRemove}
        />
      ))}
    </section>
  )
}

