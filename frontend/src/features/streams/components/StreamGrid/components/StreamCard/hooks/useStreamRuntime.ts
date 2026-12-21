import { useCallback, useEffect, useRef, useSyncExternalStore } from "react";

import { streamConnectionCoordinator } from "@/features/streams/services/streamConnectionCoordinator";
import type { StreamRecord } from "@/features/streams/types";

export function useStreamRuntime(stream: StreamRecord) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const subscribe = useCallback(
    (listener: () => void) =>
      streamConnectionCoordinator.subscribeToStream(stream.id, listener),
    [stream.id],
  );
  const getSnapshot = useCallback(
    () => streamConnectionCoordinator.getStreamSnapshot(stream.id),
    [stream.id],
  );
  const runtime = useSyncExternalStore(subscribe, getSnapshot, getSnapshot);

  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;
    return streamConnectionCoordinator.attachVideo(stream, video);
  }, [stream]);

  const retry = useCallback(
    () => streamConnectionCoordinator.retry(stream.id),
    [stream.id],
  );
  const togglePause = useCallback(
    () => streamConnectionCoordinator.togglePause(stream.id),
    [stream.id],
  );
  return { videoRef, runtime, retry, togglePause };
}
