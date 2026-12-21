import {
  LIVE_BUFFER_SECONDS,
  MAX_APPEND_QUEUE,
} from "./streamConnectionConstants";
import { getFmp4MimeType } from "./fmp4Codec";
import type { MediaUnit, StreamMediaHandle } from "./streamConnectionTypes";

export class StreamMediaSession implements StreamMediaHandle {
  private readonly video: HTMLVideoElement;
  private readonly onError: (message: string) => void;
  private mediaSource: MediaSource | null = null;
  private sourceBuffer: SourceBuffer | null = null;
  private objectUrl: string | null = null;
  private mimeType: string | null = null;
  private initializationReceived = false;
  private units: MediaUnit[] = [];
  private generation = 0;
  private paused: boolean;
  private playPending = false;
  private latestPausedFragment: ArrayBuffer | null = null;
  private resumeAtLiveEdge = false;

  constructor(
    video: HTMLVideoElement,
    onError: (message: string) => void,
    initiallyPaused = false,
  ) {
    this.video = video;
    this.onError = onError;
    this.paused = initiallyPaused;
  }

  reset(): boolean {
    this.disposeMedia();
    this.generation += 1;
    this.initializationReceived = false;
    this.units = [];
    this.latestPausedFragment = null;
    this.playPending = false;
    // New and reconnected sessions must start from the newest buffered media.
    // RTSP timestamps may not begin at zero, so leaving currentTime at zero can
    // keep the element outside the available ranges until the user resumes it.
    this.resumeAtLiveEdge = true;

    try {
      const generation = this.generation;
      const mediaSource = new MediaSource();
      this.mediaSource = mediaSource;
      this.objectUrl = URL.createObjectURL(mediaSource);
      this.video.src = this.objectUrl;
      this.video.muted = true;
      this.video.playsInline = true;
      mediaSource.addEventListener("sourceopen", () => {
        if (this.isCurrent(mediaSource, generation)) this.flush();
      });
      mediaSource.addEventListener("sourceended", () => {
        if (this.isCurrent(mediaSource, generation))
          this.onError("The browser ended the media stream.");
      });
      return true;
    } catch {
      this.onError("This browser cannot play camera streams.");
      return false;
    }
  }

  append(data: ArrayBuffer) {
    const initialization = !this.initializationReceived;
    if (initialization) {
      const mimeType = getFmp4MimeType(data);
      if (!mimeType || !MediaSource.isTypeSupported(mimeType)) {
        this.onError("This camera stream uses an unsupported video format.");
        return;
      }
      this.mimeType = mimeType;
      this.initializationReceived = true;
    }

    if (!initialization && this.paused) {
      this.latestPausedFragment = data;
      return;
    }

    if (this.units.length >= MAX_APPEND_QUEUE) {
      this.onError("The browser could not keep up with this stream.");
      return;
    }
    this.units.push({ data, initialization });
    this.flush();
  }

  setPaused(paused: boolean) {
    if (this.paused === paused) return;
    this.paused = paused;
    if (paused) {
      this.video.pause();
      this.playPending = false;
      this.latestPausedFragment = null;
      this.units = this.units.filter((unit) => unit.initialization);
      return;
    }

    this.resumeAtLiveEdge = true;
    if (this.latestPausedFragment) {
      this.units = [
        ...this.units.filter((unit) => unit.initialization),
        { data: this.latestPausedFragment, initialization: false },
      ];
      this.latestPausedFragment = null;
    }
    this.flush();
  }

  dispose() {
    this.generation += 1;
    this.disposeMedia();
    this.units = [];
    this.latestPausedFragment = null;
    this.resumeAtLiveEdge = false;
  }

  private flush() {
    const mediaSource = this.mediaSource;
    if (!mediaSource || mediaSource.readyState !== "open" || !this.mimeType)
      return;
    const generation = this.generation;

    if (!this.sourceBuffer) {
      try {
        this.sourceBuffer = mediaSource.addSourceBuffer(this.mimeType);
        this.sourceBuffer.addEventListener("updateend", () => {
          if (this.isCurrent(mediaSource, generation)) this.flush();
        });
        this.sourceBuffer.addEventListener("error", () => {
          if (this.isCurrent(mediaSource, generation))
            this.onError("The browser could not decode this stream.");
        });
      } catch {
        this.onError("This camera stream uses an unsupported video format.");
        return;
      }
    }

    const sourceBuffer = this.sourceBuffer;
    const unit = this.units[0];
    if (!sourceBuffer || sourceBuffer.updating) return;
    if (!unit) {
      this.seekToLiveEdge(sourceBuffer);
      if (sourceBuffer.buffered.length > 0) this.ensurePlaying();
      return;
    }

    if (!unit.initialization && sourceBuffer.buffered.length > 0) {
      const firstStart = sourceBuffer.buffered.start(0);
      const firstEnd = sourceBuffer.buffered.end(0);
      const removeEnd = Math.min(
        firstEnd,
        this.video.currentTime - LIVE_BUFFER_SECONDS,
      );
      if (removeEnd > firstStart) {
        try {
          sourceBuffer.remove(firstStart, removeEnd);
          return;
        } catch {
          // Leave the bounded queue intact and let append report a terminal failure.
        }
      }
    }

    try {
      sourceBuffer.appendBuffer(unit.data);
      this.units.shift();
    } catch (error) {
      if (
        error instanceof DOMException &&
        error.name === "QuotaExceededError"
      ) {
        this.removeOldestBufferedRange(sourceBuffer);
      } else {
        this.onError("The browser could not decode this stream.");
      }
    }
  }

  private seekToLiveEdge(sourceBuffer: SourceBuffer) {
    if (!this.resumeAtLiveEdge || sourceBuffer.buffered.length === 0) return;
    const lastRange = sourceBuffer.buffered.length - 1;
    const rangeStart = sourceBuffer.buffered.start(lastRange);
    const rangeEnd = sourceBuffer.buffered.end(lastRange);
    this.video.currentTime = Math.max(rangeStart, rangeEnd - 0.05);
    this.resumeAtLiveEdge = false;
  }

  private ensurePlaying() {
    if (this.paused || !this.video.paused || this.playPending) return;
    this.playPending = true;
    void this.video
      .play()
      .catch(() => undefined)
      .finally(() => {
        this.playPending = false;
      });
  }

  private removeOldestBufferedRange(sourceBuffer: SourceBuffer) {
    if (sourceBuffer.buffered.length === 0) {
      this.onError("The browser ran out of space for this stream.");
      return;
    }
    const start = sourceBuffer.buffered.start(0);
    const end = Math.min(
      sourceBuffer.buffered.end(0),
      this.video.currentTime - 10,
    );
    if (end <= start) {
      this.onError("The browser ran out of space for this stream.");
      return;
    }
    try {
      sourceBuffer.remove(start, end);
    } catch {
      this.onError("The browser ran out of space for this stream.");
    }
  }

  private disposeMedia() {
    if (this.sourceBuffer?.updating) {
      try {
        this.sourceBuffer.abort();
      } catch {
        // The buffer may already be detached.
      }
    }
    this.video.pause();
    this.playPending = false;
    this.video.removeAttribute("src");
    this.video.load();
    if (this.objectUrl) URL.revokeObjectURL(this.objectUrl);
    this.sourceBuffer = null;
    this.mediaSource = null;
    this.objectUrl = null;
    this.mimeType = null;
  }

  private isCurrent(mediaSource: MediaSource, generation: number) {
    return this.mediaSource === mediaSource && this.generation === generation;
  }
}
