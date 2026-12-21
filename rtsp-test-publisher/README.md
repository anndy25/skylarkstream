# RTSP test streams

The Compose stack runs one FFmpeg publisher container and one MediaMTX server. The publisher loops the four existing MP4 files in `media/`, transcodes them to low-resolution H.264, and publishes them as separate streams. FFmpeg and MediaMTX run in containers; neither needs to be installed on the host.

| Path | Video source |
| --- | --- |
| `/camera1` | `media/video1.mp4` |
| `/camera2` | `media/video2.mp4` |
| `/camera3` | `media/video3.mp4` |
| `/camera4` | `media/video4.mp4` |

## Start and stop

Run from the repository root:

```bash
docker compose up -d --build
docker compose logs -f mediamtx rtsp-test-publisher
```

Stop the stack with:

```bash
docker compose down
```

## Stream URLs

From the host machine, the streams are available at:

```text
rtsp://localhost:8554/camera1
rtsp://localhost:8554/camera2
rtsp://localhost:8554/camera3
rtsp://localhost:8554/camera4
```

The backend runs inside Compose, so when adding these test streams through the app use the MediaMTX service hostname:

```text
rtsp://mediamtx:8554/camera1
rtsp://mediamtx:8554/camera2
rtsp://mediamtx:8554/camera3
rtsp://mediamtx:8554/camera4
```

Compose allows the exact `mediamtx` service hostname through the backend's RTSP destination policy. Other private camera destinations still require an explicit `ALLOWED_CAMERA_CIDRS` entry in `.env`.

## Verify

Check service state and publisher startup:

```bash
docker compose ps
docker compose logs --tail=80 rtsp-test-publisher
```

Probe each path from the publisher container (which includes FFmpeg):

```bash
for camera in camera1 camera2 camera3 camera4; do
  docker compose exec -T rtsp-test-publisher \
    ffmpeg -hide_banner -loglevel error -rtsp_transport tcp \
    -i "rtsp://mediamtx:8554/${camera}" -t 2 -f null -
done
```

The publisher waits for MediaMTX's RTSP port before it starts. Each source runs in its own supervised FFmpeg process and is restarted if it exits; Compose restarts the publisher container if the supervisor itself exits.
