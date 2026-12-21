import type { AvcConfiguration, Fmp4Box } from "./fmp4CodecTypes";

function boxesIn(data: Uint8Array, start: number, end: number): Fmp4Box[] {
  const boxes: Fmp4Box[] = [];
  const view = new DataView(data.buffer, data.byteOffset, data.byteLength);
  let cursor = start;

  while (cursor + 8 <= end) {
    const shortSize = view.getUint32(cursor);
    const type = String.fromCharCode(...data.subarray(cursor + 4, cursor + 8));
    let size = shortSize;
    let headerSize = 8;

    if (shortSize === 1) {
      if (cursor + 16 > end) break;
      const largeSize = view.getBigUint64(cursor + 8);
      if (largeSize > BigInt(Number.MAX_SAFE_INTEGER)) break;
      size = Number(largeSize);
      headerSize = 16;
    } else if (shortSize === 0) {
      size = end - cursor;
    }

    if (size < headerSize || cursor + size > end) break;
    boxes.push({
      type,
      start: cursor,
      payloadStart: cursor + headerSize,
      end: cursor + size,
    });
    cursor += size;
  }

  return boxes;
}

function child(
  box: Fmp4Box,
  data: Uint8Array,
  type: string,
): Fmp4Box | undefined {
  return boxesIn(data, box.payloadStart, box.end).find(
    (candidate) => candidate.type === type,
  );
}

function findAvcConfiguration(data: Uint8Array): AvcConfiguration | undefined {
  const moov = boxesIn(data, 0, data.length).find((box) => box.type === "moov");
  if (!moov) return undefined;

  for (const trak of boxesIn(data, moov.payloadStart, moov.end).filter(
    (box) => box.type === "trak",
  )) {
    const mdia = child(trak, data, "mdia");
    const minf = mdia && child(mdia, data, "minf");
    const stbl = minf && child(minf, data, "stbl");
    const stsd = stbl && child(stbl, data, "stsd");
    if (!stsd) continue;

    const entries = boxesIn(data, stsd.payloadStart + 8, stsd.end);
    for (const sample of entries) {
      if (sample.type !== "avc1" && sample.type !== "avc3") continue;
      const avcC = boxesIn(data, sample.payloadStart + 78, sample.end).find(
        (box) => box.type === "avcC",
      );
      if (avcC && avcC.end - avcC.payloadStart >= 4)
        return { sampleType: sample.type, box: avcC };
    }
  }

  return undefined;
}

export function getFmp4MimeType(
  initializationSegment: ArrayBuffer,
): string | null {
  const data = new Uint8Array(initializationSegment);
  const config = findAvcConfiguration(data);
  if (!config) return null;

  const profile = data[config.box.payloadStart + 1];
  const compatibility = data[config.box.payloadStart + 2];
  const level = data[config.box.payloadStart + 3];
  const codec = `${config.sampleType}.${[profile, compatibility, level].map((value) => value.toString(16).padStart(2, "0")).join("")}`;
  return `video/mp4; codecs="${codec}"`;
}
