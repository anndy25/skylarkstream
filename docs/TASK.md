# RTSP Stream Viewer

A full-stack web application that lets users add RTSP stream URLs and view live streams in a browser. Built with **React (TypeScript)** on the frontend and **Go** on the backend, using **FFmpeg** to transcode RTSP to a browser-friendly format streamed over **WebSockets**.

---

## Features

- Add and manage RTSP stream URLs
- View one or multiple live streams simultaneously in a responsive grid
- Play / pause individual streams
- Graceful handling of connection errors and invalid streams
- Clean, responsive UI
- WebSocket-based video delivery (no HLS latency)

---

## Tech Stack

| Layer      | Technology                                  |
| ---------- | ------------------------------------------- |
| Frontend   | React, TypeScript, Vite                     |
| Backend    | Go (Golang), Gorilla WebSocket              |
| Media      | FFmpeg (RTSP → MPEG-TS / fragmented MP4)    |
| Deployment | Vercel (frontend), Render/Railway (backend) |

---

## Architecture

┌──────────────┐ WebSocket ┌──────────────┐ RTSP ┌──────────┐
│ Browser │ ◄──────────────────────► │ Go Backend │ ◄────────────────► │ Camera │
│ (React) │ binary video frames │ (FFmpeg) │ │ / Feed │
└──────────────┘ └──────────────┘ └──────────┘

1. User submits an RTSP URL in the frontend.
2. Frontend opens a WebSocket connection to `/ws?url=<encoded-rtsp-url>`.
3. Backend spawns an FFmpeg process that pulls the RTSP stream and outputs fragmented MP4 / MPEG-TS to stdout.
4. Backend reads FFmpeg stdout and forwards binary chunks over the WebSocket.
5. Frontend feeds chunks into a `MediaSource` (MSE) buffer and plays the video.

Each stream gets its own FFmpeg process and WebSocket connection, so multiple streams run concurrently.

## Deployment

Host the frontend on Vercel, Render, Railway or a similar service
Deploy the backend on a platform of your choice (Vercel, Render, Railway, etc.)
Provide clear instructions for running the application locally

### Test RTSP Streams

For testing purposes, set up your own RTSP streams using MediaMTX and FFmpeg.
