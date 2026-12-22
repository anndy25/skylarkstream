# RTSP Stream Viewer

Live App: https://skylarkstream.aniketmane.in/

A multi-stream RTSP monitoring web application built with a React + TypeScript + Vite frontend and a Go (Gin) + FFmpeg WebSocket streaming backend.

---

## Screenshots

### Multi-Stream Grid
![Multi-Stream Grid](docs/screenshots/dashboard-grid.jpg)

### Add Stream Modal
![Add Stream Modal](docs/screenshots/add-stream-modal.jpg)

### Focused Stream View
![Focused Stream View](docs/screenshots/focused-stream.jpg)

---

## Running Locally with Docker

### Using `make` (Recommended)

```bash
# Creates default backend/.env and frontend/.env (if missing) and starts all services
make up
```

Useful `make` commands:

- `make env` — Create `backend/.env` and `frontend/.env` from `.env.example` if missing.
- `make up` — Start all services (`backend`, `frontend`, `mediamtx`, `rtsp-test-publisher`).
- `make up-app` — Start only `backend` and `frontend` (without `mediamtx` and `rtsp-test-publisher`).
- `make down` — Stop all containers.
- `make logs` — Follow container logs.

### Using Docker Compose Directly

```bash
cp backend/.env.example backend/.env
cp frontend/.env.example frontend/.env
docker compose up -d --build
```

Stop with:

```bash
docker compose down
```

---

## Local URLs

| Service                        | URL                            |
| ------------------------------ | ------------------------------ |
| **Web Application (Frontend)** | `http://localhost:5173`        |
| **Backend Health Check**       | `http://localhost:8080/health` |
| **Backend WebSocket**          | `ws://localhost:8080/ws`       |
| **MediaMTX RTSP Server**       | `rtsp://localhost:8554`        |

---

## How to Add an RTSP Stream URL

1. Open `http://localhost:5173`.
2. Click **Add your first stream** (or **Add Stream** in the header).
3. Enter the **RTSP URL** (e.g. `rtsp://mediamtx:8554/camera1`) and **Stream name** (e.g. `Camera 1`).
4. Click **Add stream**.

---

## Local MediaMTX RTSP Streams

The local `rtsp-test-publisher` container streams four sample videos to MediaMTX. Use these URLs in the app:

| Stream Path | Source Video                           | RTSP URL to Add in App         |
| ----------- | -------------------------------------- | ------------------------------ |
| `/camera1`  | `rtsp-test-publisher/media/video1.mp4` | `rtsp://mediamtx:8554/camera1` |
| `/camera2`  | `rtsp-test-publisher/media/video2.mp4` | `rtsp://mediamtx:8554/camera2` |
| `/camera3`  | `rtsp-test-publisher/media/video3.mp4` | `rtsp://mediamtx:8554/camera3` |
| `/camera4`  | `rtsp-test-publisher/media/video4.mp4` | `rtsp://mediamtx:8554/camera4` |

---

## Running Without MediaMTX and `rtsp-test-publisher`

To run only `backend` and `frontend` (for external or LAN RTSP cameras):

```bash
make up-app
# or: docker compose up -d --build backend frontend
```

By default, `backend/.env.example` sets `ALLOWED_CAMERA_CIDRS=0.0.0.0/0,::/0` so all RTSP destinations are allowed without restrictions.
