import { MAX_ACTIVE_STREAMS, MAX_ALLOWED_ACTIVE_STREAMS } from '@/features/streams/constants'
import { getFmp4MimeType } from '@/features/streams/services/fmp4Codec'
import type { ConnectionCounts, StreamConnectionStatus, StreamRecord, StreamRuntimeSnapshot } from '@/features/streams/types'

const EMPTY_RUNTIME: StreamRuntimeSnapshot = { status: 'idle', errorMessage: null }
const MAX_APPEND_QUEUE = 8
const LIVE_BUFFER_SECONDS = 30
const BACKEND_WS_URL = import.meta.env.VITE_BACKEND_WS_URL || 'ws://localhost:8080'

type MediaUnit = { data: ArrayBuffer; initialization: boolean }
type StreamEntry = {
  stream: StreamRecord
  video: HTMLVideoElement | null
  status: StreamRuntimeSnapshot
  generation: number
  socket: WebSocket | null
  mediaSource: MediaSource | null
  sourceBuffer: SourceBuffer | null
  objectUrl: string | null
  mimeType: string | null
  initializationReceived: boolean
  units: MediaUnit[]
}

class StreamConnectionCoordinator {
  private readonly entries = new Map<string, StreamEntry>()
  private readonly statusListeners = new Map<string, Set<() => void>>()
  private readonly countListeners = new Set<() => void>()
  private desired: StreamRecord[] = []
  private counts: ConnectionCounts = { active: 0, queued: 0, live: 0 }

  reconcile(streams: StreamRecord[]) {
    this.desired = streams.slice(0, MAX_ALLOWED_ACTIVE_STREAMS)
    const desiredIds = new Set(this.desired.map((stream) => stream.id))

    for (const [id, entry] of this.entries) {
      const desiredStream = this.desired.find((stream) => stream.id === id)
      if (!desiredStream) {
        this.dispose(entry)
        this.entries.delete(id)
      } else if (desiredStream.rtspUrl !== entry.stream.rtspUrl) {
        const video = entry.video
        this.dispose(entry)
        entry.stream = desiredStream
        entry.video = video
        entry.status = EMPTY_RUNTIME
      }
    }

    for (const stream of this.desired) {
      if (!this.entries.has(stream.id)) this.entries.set(stream.id, this.createEntry(stream))
    }
    for (const id of desiredIds) this.notifyStatus(id)
    this.fillSlots()
  }

  attachVideo(stream: StreamRecord, video: HTMLVideoElement): () => void {
    let entry = this.entries.get(stream.id)
    if (!entry) {
      entry = this.createEntry(stream)
      this.entries.set(stream.id, entry)
    }
    entry.video = video
    this.fillSlots()
    return () => {
      const current = this.entries.get(stream.id)
      if (current === entry && current.video === video) current.video = null
    }
  }

  subscribeToStream(id: string, listener: () => void) {
    const listeners = this.statusListeners.get(id) ?? new Set<() => void>()
    listeners.add(listener)
    this.statusListeners.set(id, listeners)
    return () => {
      listeners.delete(listener)
      if (listeners.size === 0) this.statusListeners.delete(id)
    }
  }

  getStreamSnapshot(id: string): StreamRuntimeSnapshot {
    return this.entries.get(id)?.status ?? EMPTY_RUNTIME
  }

  subscribeToCounts(listener: () => void) {
    this.countListeners.add(listener)
    return () => this.countListeners.delete(listener)
  }

  getCountsSnapshot() {
    return this.counts
  }

  retry(id: string) {
    const entry = this.entries.get(id)
    if (!entry || !this.desired.some((stream) => stream.id === id)) return
    if (entry.socket) {
      const socket = entry.socket
      entry.socket = null
      socket.onmessage = null
      socket.onerror = null
      socket.onclose = null
      if (socket.readyState < WebSocket.CLOSING) socket.close()
    }
    this.disposeMedia(entry)
    entry.generation += 1
    entry.socket = null
    entry.status = EMPTY_RUNTIME
    this.notifyStatus(id)
    this.fillSlots()
  }

  private createEntry(stream: StreamRecord): StreamEntry {
    return {
      stream,
      video: null,
      status: EMPTY_RUNTIME,
      generation: 0,
      socket: null,
      mediaSource: null,
      sourceBuffer: null,
      objectUrl: null,
      mimeType: null,
      initializationReceived: false,
      units: [],
    }
  }

  private fillSlots() {
    for (const stream of this.desired) {
      const entry = this.entries.get(stream.id)
      if (!entry || !entry.video || entry.socket || entry.status.status === 'error') continue
      if (this.activeCount() >= MAX_ACTIVE_STREAMS) {
        this.setStatus(entry, 'queued')
        continue
      }
      this.start(entry)
    }
    this.publishCounts()
  }

  private start(entry: StreamEntry) {
    const video = entry.video
    if (!video) return
    const generation = ++entry.generation
    this.disposeMedia(entry)
    entry.initializationReceived = false
    entry.units = []
    try {
      this.createMediaSource(entry, video, generation)
    } catch {
      this.setStatus(entry, 'error', 'This browser cannot play camera streams.')
      this.publishCounts()
      return
    }

    let socket: WebSocket
    try {
      const url = new URL('/ws', BACKEND_WS_URL)
      url.searchParams.set('url', entry.stream.rtspUrl)
      socket = new WebSocket(url)
    } catch {
      this.setStatus(entry, 'error', 'Could not start this stream.')
      this.publishCounts()
      return
    }

    entry.socket = socket
    socket.binaryType = 'arraybuffer'
    this.setStatus(entry, 'starting')
    socket.onmessage = (event) => {
      if (!this.isCurrent(entry, generation)) return
      if (typeof event.data === 'string') this.handleControlMessage(entry, event.data, generation)
      else if (event.data instanceof ArrayBuffer) this.handleBinaryMessage(entry, event.data, generation)
      else this.fail(entry, generation, 'The stream returned an unsupported media message.')
    }
    socket.onerror = () => {
      if (this.isCurrent(entry, generation)) this.setStatus(entry, 'error', 'Unable to connect to this stream.')
    }
    socket.onclose = () => {
      if (!this.isCurrent(entry, generation)) return
      entry.socket = null
      if (entry.status.status !== 'error') this.setStatus(entry, 'error', 'The stream connection closed.')
      this.publishCounts()
      this.fillSlots()
    }
    this.publishCounts()
  }

  private createMediaSource(entry: StreamEntry, video: HTMLVideoElement, generation: number) {
    const mediaSource = new MediaSource()
    const objectUrl = URL.createObjectURL(mediaSource)
    entry.mediaSource = mediaSource
    entry.objectUrl = objectUrl
    video.src = objectUrl
    video.muted = true
    video.playsInline = true
    mediaSource.addEventListener('sourceopen', () => {
      if (this.isCurrent(entry, generation) && entry.mediaSource === mediaSource) this.flushMedia(entry, generation)
    })
    mediaSource.addEventListener('sourceended', () => {
      if (this.isCurrent(entry, generation) && entry.mediaSource === mediaSource) this.fail(entry, generation, 'The browser ended the media stream.')
    })
  }

  private handleControlMessage(entry: StreamEntry, message: string, generation: number) {
    let control: unknown
    try {
      control = JSON.parse(message)
    } catch {
      this.fail(entry, generation, 'The stream sent an invalid status message.')
      return
    }
    if (typeof control !== 'object' || control === null || !('type' in control) || !('state' in control)) return
    const { type, state } = control as { type?: unknown; state?: unknown }
    if (type !== 'state') return
    if (state === 'starting' || state === 'live' || state === 'reconnecting' || state === 'error') {
      if (state === 'reconnecting') {
        const video = entry.video
        this.disposeMedia(entry)
        if (video) {
          try {
            this.createMediaSource(entry, video, generation)
          } catch {
            this.fail(entry, generation, 'This browser cannot play camera streams.')
            return
          }
        }
      }
      this.setStatus(entry, state, state === 'error' ? 'The stream could not be played.' : null)
    }
  }

  private handleBinaryMessage(entry: StreamEntry, data: ArrayBuffer, generation: number) {
    const initialization = !entry.initializationReceived
    if (initialization) {
      const mimeType = getFmp4MimeType(data)
      if (!mimeType || !MediaSource.isTypeSupported(mimeType)) {
        this.fail(entry, generation, 'This camera stream uses an unsupported video format.')
        return
      }
      entry.mimeType = mimeType
      entry.initializationReceived = true
    }

    if (entry.units.length >= MAX_APPEND_QUEUE) {
      this.fail(entry, generation, 'The browser could not keep up with this stream.')
      return
    }
    entry.units.push({ data, initialization })
    this.flushMedia(entry, generation)
  }

  private flushMedia(entry: StreamEntry, generation: number) {
    const mediaSource = entry.mediaSource
    if (!mediaSource || mediaSource.readyState !== 'open' || !entry.mimeType) return

    if (!entry.sourceBuffer) {
      try {
        entry.sourceBuffer = mediaSource.addSourceBuffer(entry.mimeType)
        entry.sourceBuffer.addEventListener('updateend', () => this.flushMedia(entry, generation))
        entry.sourceBuffer.addEventListener('error', () => this.fail(entry, generation, 'The browser could not decode this stream.'))
      } catch {
        this.fail(entry, generation, 'This camera stream uses an unsupported video format.')
        return
      }
    }

    const sourceBuffer = entry.sourceBuffer
    const unit = entry.units[0]
    if (!sourceBuffer || !unit || sourceBuffer.updating) return

    const video = entry.video
    if (!unit.initialization && video && sourceBuffer.buffered.length > 0) {
      const firstStart = sourceBuffer.buffered.start(0)
      const firstEnd = sourceBuffer.buffered.end(0)
      const removeEnd = Math.min(firstEnd, video.currentTime - LIVE_BUFFER_SECONDS)
      if (removeEnd > firstStart) {
        try {
          sourceBuffer.remove(firstStart, removeEnd)
          return
        } catch {
          // Keep the bounded queue and let append report a terminal error if it cannot proceed.
        }
      }
    }

    try {
      sourceBuffer.appendBuffer(unit.data)
      entry.units.shift()
      if (!unit.initialization && video) void video.play().catch(() => undefined)
    } catch (error) {
      if (error instanceof DOMException && error.name === 'QuotaExceededError') {
        const firstStart = sourceBuffer.buffered.length > 0 ? sourceBuffer.buffered.start(0) : 0
        const firstEnd = sourceBuffer.buffered.length > 0 ? sourceBuffer.buffered.end(0) : 0
        const removeEnd = Math.min(firstEnd, (video?.currentTime ?? 0) - 10)
        if (removeEnd > firstStart) {
          try {
            sourceBuffer.remove(firstStart, removeEnd)
            return
          } catch {
            this.fail(entry, generation, 'The browser ran out of space for this stream.')
            return
          }
        }
        this.fail(entry, generation, 'The browser ran out of space for this stream.')
      } else {
        this.fail(entry, generation, 'The browser could not decode this stream.')
      }
    }
  }

  private fail(entry: StreamEntry, generation: number, message: string) {
    if (!this.isCurrent(entry, generation)) return
    this.setStatus(entry, 'error', message)
    if (entry.socket && entry.socket.readyState < WebSocket.CLOSING) entry.socket.close()
  }

  private setStatus(entry: StreamEntry, status: StreamConnectionStatus, errorMessage: string | null = null) {
    if (entry.status.status === status && entry.status.errorMessage === errorMessage) return
    entry.status = { status, errorMessage }
    this.notifyStatus(entry.stream.id)
    this.publishCounts()
  }

  private dispose(entry: StreamEntry) {
    entry.generation += 1
    const socket = entry.socket
    entry.socket = null
    if (socket) {
      socket.onmessage = null
      socket.onerror = null
      socket.onclose = null
      if (socket.readyState < WebSocket.CLOSING) socket.close()
    }
    this.disposeMedia(entry)
    entry.video = null
    entry.status = EMPTY_RUNTIME
    this.notifyStatus(entry.stream.id)
  }

  private disposeMedia(entry: StreamEntry) {
    if (entry.sourceBuffer?.updating) {
      try {
        entry.sourceBuffer.abort()
      } catch {
        // The buffer may already be detached.
      }
    }
    const video = entry.video
    if (video) {
      video.pause()
      video.removeAttribute('src')
      video.load()
    }
    if (entry.objectUrl) URL.revokeObjectURL(entry.objectUrl)
    entry.sourceBuffer = null
    entry.mediaSource = null
    entry.objectUrl = null
    entry.mimeType = null
    entry.initializationReceived = false
    entry.units = []
  }

  private isCurrent(entry: StreamEntry, generation: number) {
    return entry.generation === generation && this.entries.get(entry.stream.id) === entry
  }

  private activeCount() {
    return [...this.entries.values()].filter((entry) => entry.socket !== null).length
  }

  private publishCounts() {
    const active = this.activeCount()
    const queued = this.desired.filter((stream) => this.entries.get(stream.id)?.status.status === 'queued').length
    const live = this.desired.filter((stream) => this.entries.get(stream.id)?.status.status === 'live').length
    if (active === this.counts.active && queued === this.counts.queued && live === this.counts.live) return
    this.counts = { active, queued, live }
    for (const listener of this.countListeners) listener()
  }

  private notifyStatus(id: string) {
    for (const listener of this.statusListeners.get(id) ?? []) listener()
  }
}

export const streamConnectionCoordinator = new StreamConnectionCoordinator()
