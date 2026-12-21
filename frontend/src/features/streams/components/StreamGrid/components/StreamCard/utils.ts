export function safeDisplayURL(raw: string): string {
  try {
    const url = new URL(raw)
    const host = url.port ? `${url.hostname}:${url.port}` : url.hostname
    return `${url.protocol}//${host}${url.pathname}`
  } catch {
    return 'RTSP camera'
  }
}
