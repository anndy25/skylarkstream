export function safeDisplayURL(raw: string): string {
  try {
    const url = new URL(raw)
    const host = url.port ? `${url.hostname}:${url.port}` : url.hostname
    return `${url.protocol}//${host}${url.pathname}`
  } catch {
    return 'RTSP camera'
  }
}

export function getStatusLabel(status: string): string {
  const labels: Record<string, string> = {
    idle: 'Ready',
    queued: 'Waiting for a stream slot',
    starting: 'Connecting',
    live: 'Live',
    reconnecting: 'Reconnecting',
    error: 'Error',
  }
  return labels[status] ?? 'Ready'
}

export function getStatusDotClassName(status: string): string {
  const classes: Record<string, string> = {
    idle: 'bg-zinc-500',
    queued: 'bg-amber-400',
    starting: 'animate-pulse bg-blue-400',
    live: 'bg-emerald-400',
    reconnecting: 'animate-pulse bg-amber-400',
    error: 'bg-red-400',
  }
  return classes[status] ?? classes.idle
}
