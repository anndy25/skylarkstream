import {
  BACKEND_WS_URL,
  EMPTY_STREAM_RUNTIME,
  MAX_ACTIVE_STREAMS,
  MAX_ALLOWED_ACTIVE_STREAMS,
} from './streamConnectionConstants'
import { StreamMediaSession } from './streamMediaSession'
import type {
  ConnectionCounts,
  StreamConnectionStatus,
  StreamEntry,
  StreamRuntimeSnapshot,
} from './streamConnectionTypes'
import type { StreamRecord } from '@/features/streams/types'

class StreamConnectionCoordinator {
  private readonly entries = new Map<string, StreamEntry>()
  private readonly statusListeners = new Map<string, Set<() => void>>()
  private readonly countListeners = new Set<() => void>()
  private readonly closingSockets = new Set<WebSocket>()
  private desired: StreamRecord[] = []
  private desiredStreamIds = new Set<string>()
  private counts: ConnectionCounts = { active: 0, queued: 0, live: 0 }

  reconcile(streams: StreamRecord[]) {
    this.desired = streams.slice(0, MAX_ALLOWED_ACTIVE_STREAMS)
    this.desiredStreamIds = new Set(this.desired.map((stream) => stream.id))

    for (const [id, entry] of this.entries) {
      const desiredStream = this.desired.find((stream) => stream.id === id)
      if (!desiredStream) {
        this.dispose(entry)
        this.entries.delete(id)
        continue
      }
      if (desiredStream.rtspUrl !== entry.stream.rtspUrl) {
        const video = entry.video
        this.dispose(entry)
        entry.stream = desiredStream
        entry.video = video
        entry.status = EMPTY_STREAM_RUNTIME
      }
    }

    for (const stream of this.desired) {
      if (!this.entries.has(stream.id)) this.entries.set(stream.id, this.createEntry(stream))
      this.notifyStatus(stream.id)
    }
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
    return this.entries.get(id)?.status ?? EMPTY_STREAM_RUNTIME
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
    if (!entry || !this.desiredStreamIds.has(id)) return
    this.clearRetryTimer(entry)
    this.closeSocket(entry)
    entry.mediaSession?.dispose()
    entry.mediaSession = null
    entry.generation += 1
    entry.status = EMPTY_STREAM_RUNTIME
    this.notifyStatus(id)
    this.fillSlots()
  }

  private createEntry(stream: StreamRecord): StreamEntry {
    return {
      stream,
      video: null,
      status: EMPTY_STREAM_RUNTIME,
      generation: 0,
      socket: null,
      mediaSession: null,
      retryTimer: null,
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
    entry.mediaSession?.dispose()
    entry.mediaSession = new StreamMediaSession(video, (message) => this.fail(entry, generation, message))
    if (!entry.mediaSession.reset()) return

    let socket: WebSocket
    try {
      const url = new URL('/ws', BACKEND_WS_URL)
      url.searchParams.set('url', entry.stream.rtspUrl)
      socket = new WebSocket(url)
    } catch {
      this.fail(entry, generation, 'Could not start this stream.')
      return
    }

    entry.socket = socket
    socket.binaryType = 'arraybuffer'
    this.setStatus(entry, 'starting')
    socket.onmessage = (event) => {
      if (!this.isCurrent(entry, generation)) return
      if (typeof event.data === 'string') this.handleControlMessage(entry, event.data, generation)
      else if (event.data instanceof ArrayBuffer) entry.mediaSession?.append(event.data)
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
    if (state !== 'starting' && state !== 'live' && state !== 'reconnecting' && state !== 'error') return

    if (state === 'reconnecting' && !entry.mediaSession?.reset()) {
      this.fail(entry, generation, 'This browser cannot play camera streams.')
      return
    }
    this.setStatus(entry, state, state === 'error' ? 'The stream could not be played.' : null)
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
    this.clearRetryTimer(entry)
    this.closeSocket(entry)
    entry.mediaSession?.dispose()
    entry.mediaSession = null
    entry.video = null
    entry.status = EMPTY_STREAM_RUNTIME
    this.notifyStatus(entry.stream.id)
  }

  private clearRetryTimer(entry: StreamEntry) {
    if (entry.retryTimer) clearTimeout(entry.retryTimer)
    entry.retryTimer = null
  }

  private closeSocket(entry: StreamEntry) {
    const socket = entry.socket
    if (!socket) return
    entry.socket = null
    if (socket.readyState === WebSocket.CLOSED) return

    socket.onmessage = null
    socket.onerror = null
    socket.onclose = null
    this.closingSockets.add(socket)
    socket.onclose = () => {
      this.closingSockets.delete(socket)
      this.publishCounts()
      this.fillSlots()
    }

    try {
      if (socket.readyState < WebSocket.CLOSING) socket.close()
    } catch {
      this.closingSockets.delete(socket)
    }
    this.publishCounts()
  }

  private isCurrent(entry: StreamEntry, generation: number) {
    return entry.generation === generation && this.entries.get(entry.stream.id) === entry
  }

  private activeCount() {
    return [...this.entries.values()].filter((entry) => entry.socket !== null).length + this.closingSockets.size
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
