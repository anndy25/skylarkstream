import { useEffect, useMemo, useState } from 'react'
import { useShallow } from 'zustand/react/shallow'

import { STREAMS_PER_PAGE } from '@/features/streams/constants'
import { hydrateStreamStore, selectTotalPages, useStreamStore } from '@/stores/streams/streamStore'

export function useStreamDashboard() {
  const { streams, currentPage, isHydrated, hydrationHadError, addStream, removeStream, setCurrentPage } =
    useStreamStore(
      useShallow((state) => ({
        streams: state.streams,
        currentPage: state.currentPage,
        isHydrated: state.isHydrated,
        hydrationHadError: state.hydrationHadError,
        addStream: state.addStream,
        removeStream: state.removeStream,
        setCurrentPage: state.setCurrentPage,
      })),
    )

  const [addDialogOpen, setAddDialogOpen] = useState(false)
  const [focusedStreamId, setFocusedStreamId] = useState<string | null>(null)
  const totalPages = selectTotalPages(streams.length)
  const focusedStream = useMemo(
    () => streams.find((stream) => stream.id === focusedStreamId) ?? null,
    [focusedStreamId, streams],
  )
  const visibleStreams = useMemo(() => {
    if (focusedStream) return [focusedStream]
    const start = (currentPage - 1) * STREAMS_PER_PAGE
    return streams.slice(start, start + STREAMS_PER_PAGE)
  }, [currentPage, focusedStream, streams])

  useEffect(() => {
    void hydrateStreamStore()
  }, [])

  function handleRemoveStream(id: string) {
    removeStream(id)
    if (focusedStreamId === id) setFocusedStreamId(null)
  }

  function openAddDialog() {
    setAddDialogOpen(true)
  }

  function returnToGrid() {
    setFocusedStreamId(null)
  }

  return {
    streams,
    currentPage,
    isHydrated,
    hydrationHadError,
    addStream,
    focusedStream,
    focusedStreamId,
    visibleStreams,
    totalPages,
    addDialogOpen,
    setAddDialogOpen,
    setFocusedStreamId,
    setCurrentPage,
    handleRemoveStream,
    openAddDialog,
    returnToGrid,
  }
}
