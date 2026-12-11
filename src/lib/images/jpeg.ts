/**
 * Copy of a JPEG without metadata: keeps only what decoding needs (tables,
 * frame header, scans) and drops EXIF/XMP/ICC/comments and anything after the
 * end of the image (motion-photo video, gain maps). Returns null for anything
 * that is not a small, well-formed baseline or progressive JPEG.
 *
 * Used as the fallback for photos the browser already reduced and re-encoded
 * (canvas output) when the image service is not available. Pure and
 * synchronous: no server-only imports, so it can be tested directly.
 */
export const MAX_STORED_PHOTO_BYTES = 131072;
const MAX_SIDE = 1024;

export function stripJpegMetadata(input: Uint8Array): Uint8Array | null {
  const data = input;
  const n = data.length;
  if (n < 4 || n > MAX_STORED_PHOTO_BYTES * 2 || data[0] !== 0xff || data[1] !== 0xd8) return null;
  const out: Uint8Array[] = [data.subarray(0, 2)];
  let pos = 2;
  let frame = false;
  let scan = false;
  while (pos < n) {
    if (data[pos] !== 0xff) return null;
    // Fill bytes before a marker.
    while (pos + 1 < n && data[pos + 1] === 0xff) pos++;
    if (pos + 1 >= n) return null;
    const marker = data[pos + 1];
    if (marker === 0xd9) {
      out.push(data.subarray(pos, pos + 2));
      if (!frame || !scan) return null;
      const total = out.reduce((sum, part) => sum + part.length, 0);
      if (total > MAX_STORED_PHOTO_BYTES) return null;
      const result = new Uint8Array(total);
      let offset = 0;
      for (const part of out) { result.set(part, offset); offset += part.length; }
      return result;
    }
    // Standalone markers (no length) are not expected outside scans.
    if (marker === 0x01 || (marker >= 0xd0 && marker <= 0xd7) || marker === 0xd8 || marker === 0x00) return null;
    if (pos + 4 > n) return null;
    const length = (data[pos + 2] << 8) | data[pos + 3];
    const end = pos + 2 + length;
    if (length < 2 || end > n) return null;
    if (marker >= 0xc0 && marker <= 0xcf && marker !== 0xc4 && marker !== 0xc8 && marker !== 0xcc) {
      // Frame header: only baseline, extended and progressive Huffman JPEGs.
      if (![0xc0, 0xc1, 0xc2].includes(marker) || frame || length < 8) return null;
      const height = (data[pos + 5] << 8) | data[pos + 6];
      const width = (data[pos + 7] << 8) | data[pos + 8];
      if (!width || !height || width > MAX_SIDE || height > MAX_SIDE) return null;
      frame = true;
    }
    const isApp = marker >= 0xe0 && marker <= 0xef;
    // JFIF (APP0) and Adobe (APP14) headers carry colour information; at their
    // minimal size they have no room for a thumbnail or metadata.
    const keepApp = (marker === 0xe0 || marker === 0xee) && length <= 16;
    if ((isApp && !keepApp) || marker === 0xfe) {
      pos = end;
      continue;
    }
    out.push(data.subarray(pos, end));
    pos = end;
    if (marker === 0xda) {
      if (!frame) return null;
      scan = true;
      // Entropy-coded data runs until the next marker that is not a stuffed
      // zero byte or a restart marker.
      const start = pos;
      while (pos < n && !(data[pos] === 0xff && pos + 1 < n && data[pos + 1] !== 0x00 && data[pos + 1] !== 0xff && !(data[pos + 1] >= 0xd0 && data[pos + 1] <= 0xd7))) pos++;
      out.push(data.subarray(start, pos));
    }
  }
  return null;
}
