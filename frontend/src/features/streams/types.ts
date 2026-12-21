export type StreamRecord = {
  id: string
  name: string
  rtspUrl: string
  createdAt: string
}

export type StreamDraft = {
  name?: string
  rtspUrl: string
}

export type AddStreamDialogProps = {
  open: boolean
  onOpenChange: (open: boolean) => void
  onAddStream: (draft: StreamDraft) => void
}

export type AddStreamFormValues = {
  rtspUrl: string
  name: string
}

export type StreamCardProps = {
  stream: StreamRecord
  index: number
  className?: string
  isFocused?: boolean
  onOpen: (id: string) => void
  onRemove: (id: string) => void
}

export type StreamGridProps = {
  streams: StreamRecord[]
  focusedStreamId?: string | null
  onOpen: (id: string) => void
  onRemove: (id: string) => void
}

export type PaginationProps = {
  currentPage: number
  totalPages: number
  totalStreams: number
  onPageChange: (page: number) => void
}

export type DashboardHeaderProps = {
  focusedStream: StreamRecord | null
  streamCount: number
  liveCount: number
  activeCount: number
  onBack: () => void
  onAdd: () => void
}

export type EmptyStreamStateProps = {
  onAdd: () => void
}

export type StreamConnectionStatus = 'idle' | 'queued' | 'starting' | 'live' | 'reconnecting' | 'error'

export type StreamRuntimeSnapshot = {
  status: StreamConnectionStatus
  errorMessage: string | null
}

export type ConnectionCounts = {
  active: number
  queued: number
  live: number
}

