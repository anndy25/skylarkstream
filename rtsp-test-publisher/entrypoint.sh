#!/bin/sh

set -u

MEDIAMTX_HOST="${MEDIAMTX_HOST:-mediamtx}"
MEDIAMTX_PORT="${MEDIAMTX_PORT:-8554}"
WORKER_PIDS=""

echo "Waiting for MediaMTX at ${MEDIAMTX_HOST}:${MEDIAMTX_PORT}..."
until nc -z -w 1 "$MEDIAMTX_HOST" "$MEDIAMTX_PORT"; do
  sleep 1
done
echo "MediaMTX is ready. Starting four video-file streams."

stop_publisher() {
  if [ -n "${ffmpeg_pid:-}" ]; then
    kill -TERM "$ffmpeg_pid" 2>/dev/null || true
    wait "$ffmpeg_pid" 2>/dev/null || true
  fi
  exit 0
}

run_publisher() {
  camera="$1"
  video_path="$2"
  stream_url="rtsp://${MEDIAMTX_HOST}:${MEDIAMTX_PORT}/${camera}"
  ffmpeg_pid=""

  trap stop_publisher INT TERM

  while :; do
    echo "Publishing ${stream_url}"
    ffmpeg \
      -hide_banner \
      -loglevel warning \
      -re \
      -stream_loop -1 \
      -i "$video_path" \
      -map 0:v:0 \
      -vf "scale=640:360:force_original_aspect_ratio=decrease,pad=640:360:(ow-iw)/2:(oh-ih)/2,fps=15" \
      -an \
      -c:v libx264 \
      -preset ultrafast \
      -tune zerolatency \
      -pix_fmt yuv420p \
      -g 20 \
      -f rtsp \
      -rtsp_transport tcp \
      "$stream_url" &
    ffmpeg_pid=$!

    status=0
    wait "$ffmpeg_pid" || status=$?
    ffmpeg_pid=""
    echo "Publisher ${camera} exited with status ${status}; restarting in 2 seconds."
    sleep 2
  done
}

shutdown() {
  trap - INT TERM
  for worker_pid in $WORKER_PIDS; do
    kill -TERM "$worker_pid" 2>/dev/null || true
  done
  for worker_pid in $WORKER_PIDS; do
    wait "$worker_pid" 2>/dev/null || true
  done
  exit 0
}

trap shutdown INT TERM
run_publisher camera1 /media/video1.mp4 &
WORKER_PIDS="$WORKER_PIDS $!"
run_publisher camera2 /media/video2.mp4 &
WORKER_PIDS="$WORKER_PIDS $!"
run_publisher camera3 /media/video3.mp4 &
WORKER_PIDS="$WORKER_PIDS $!"
run_publisher camera4 /media/video4.mp4 &
WORKER_PIDS="$WORKER_PIDS $!"

for worker_pid in $WORKER_PIDS; do
  wait "$worker_pid"
done
