export type ImageExt = "jpg" | "png" | "webp";

export type SanitizedImage = {
  bytes: Uint8Array;
  ext: ImageExt;
  contentType: string;
};

const PNG_KEEP = new Set(["IHDR", "PLTE", "IDAT", "IEND", "tRNS"]);

function concat(parts: readonly Uint8Array[]): Uint8Array {
  let size = 0;
  for (const part of parts) size += part.length;
  const out = new Uint8Array(size);
  let offset = 0;
  for (const part of parts) {
    out.set(part, offset);
    offset += part.length;
  }
  return out;
}

function readU32(bytes: Uint8Array, offset: number): number {
  return (
    ((bytes[offset] ?? 0) << 24) |
    ((bytes[offset + 1] ?? 0) << 16) |
    ((bytes[offset + 2] ?? 0) << 8) |
    (bytes[offset + 3] ?? 0)
  ) >>> 0;
}

function readU32LE(bytes: Uint8Array, offset: number): number {
  return (
    (bytes[offset] ?? 0) |
    ((bytes[offset + 1] ?? 0) << 8) |
    ((bytes[offset + 2] ?? 0) << 16) |
    ((bytes[offset + 3] ?? 0) << 24)
  ) >>> 0;
}

function writeU32LE(bytes: Uint8Array, offset: number, value: number): void {
  bytes[offset] = value & 0xff;
  bytes[offset + 1] = (value >>> 8) & 0xff;
  bytes[offset + 2] = (value >>> 16) & 0xff;
  bytes[offset + 3] = (value >>> 24) & 0xff;
}

function ascii(bytes: Uint8Array, offset: number, length: number): string {
  let text = "";
  for (let i = 0; i < length; i += 1) {
    text += String.fromCharCode(bytes[offset + i] ?? 0);
  }
  return text;
}

export function detectImageKind(bytes: Uint8Array): ImageExt | null {
  if (bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return "jpg";
  if (
    bytes.length >= 8 &&
    bytes[0] === 0x89 &&
    bytes[1] === 0x50 &&
    bytes[2] === 0x4e &&
    bytes[3] === 0x47 &&
    bytes[4] === 0x0d &&
    bytes[5] === 0x0a &&
    bytes[6] === 0x1a &&
    bytes[7] === 0x0a
  ) {
    return "png";
  }
  if (
    bytes.length >= 12 &&
    ascii(bytes, 0, 4) === "RIFF" &&
    ascii(bytes, 8, 4) === "WEBP"
  ) {
    return "webp";
  }
  return null;
}

function sanitizeJpeg(bytes: Uint8Array): Uint8Array | null {
  const parts: Uint8Array[] = [Uint8Array.of(0xff, 0xd8)];
  let i = 2;
  let sawScan = false;
  while (i < bytes.length) {
    if (bytes[i] !== 0xff) return null;
    while (i < bytes.length && bytes[i] === 0xff) i += 1;
    if (i >= bytes.length) return null;
    const marker = bytes[i] ?? 0;
    i += 1;
    if (marker === 0xd9) {
      parts.push(Uint8Array.of(0xff, 0xd9));
      break;
    }
    const standalone = marker === 0x01 || (marker >= 0xd0 && marker <= 0xd7);
    if (standalone) {
      parts.push(Uint8Array.of(0xff, marker));
      continue;
    }
    if (i + 1 >= bytes.length) return null;
    const length = ((bytes[i] ?? 0) << 8) | (bytes[i + 1] ?? 0);
    if (length < 2 || i + length > bytes.length) return null;
    if (marker === 0xda) {
      parts.push(Uint8Array.of(0xff, 0xda));
      parts.push(bytes.subarray(i));
      sawScan = true;
      break;
    }
    const drop = (marker >= 0xe0 && marker <= 0xef) || marker === 0xfe;
    if (!drop) {
      parts.push(Uint8Array.of(0xff, marker));
      parts.push(bytes.subarray(i, i + length));
    }
    i += length;
  }
  if (!sawScan) return null;
  return concat(parts);
}

function sanitizePng(bytes: Uint8Array): Uint8Array | null {
  const parts: Uint8Array[] = [bytes.subarray(0, 8)];
  let offset = 8;
  let ihdr = false;
  let idat = false;
  let iend = false;
  while (offset + 12 <= bytes.length) {
    const length = readU32(bytes, offset);
    const end = offset + 12 + length;
    if (end > bytes.length) return null;
    const type = ascii(bytes, offset + 4, 4);
    if (PNG_KEEP.has(type)) parts.push(bytes.subarray(offset, end));
    if (type === "IHDR") ihdr = true;
    if (type === "IDAT") idat = true;
    if (type === "IEND") {
      iend = true;
      break;
    }
    offset = end;
  }
  if (!ihdr || !idat || !iend) return null;
  return concat(parts);
}

function sanitizeWebp(bytes: Uint8Array): Uint8Array | null {
  const chunks: Uint8Array[] = [];
  let offset = 12;
  let image = false;
  while (offset + 8 <= bytes.length) {
    const type = ascii(bytes, offset, 4);
    const size = readU32LE(bytes, offset + 4);
    const dataEnd = offset + 8 + size;
    const padded = dataEnd + (size % 2);
    if (dataEnd > bytes.length) return null;
    const end = Math.min(padded, bytes.length);
    if (type === "VP8 " || type === "VP8L" || type === "VP8X") image = true;
    if (type !== "EXIF" && type !== "XMP ") chunks.push(bytes.subarray(offset, end));
    offset = end;
  }
  if (!image || chunks.length === 0) return null;
  let payload = 4;
  for (const chunk of chunks) payload += chunk.length;
  const out = new Uint8Array(8 + payload);
  out.set([0x52, 0x49, 0x46, 0x46], 0);
  writeU32LE(out, 4, payload);
  out.set([0x57, 0x45, 0x42, 0x50], 8);
  let cursor = 12;
  for (const chunk of chunks) {
    out.set(chunk, cursor);
    cursor += chunk.length;
  }
  return out;
}

/** Drop EXIF, XMP, comments, and text chunks. The stored bytes are not the upload verbatim. */
export function sanitizeImage(bytes: Uint8Array): SanitizedImage | null {
  const kind = detectImageKind(bytes);
  if (!kind) return null;
  const cleaned = kind === "jpg" ? sanitizeJpeg(bytes) : kind === "png" ? sanitizePng(bytes) : sanitizeWebp(bytes);
  if (!cleaned || cleaned.length === 0 || cleaned.length > bytes.length + 64) return null;
  if (kind === "jpg") return { bytes: cleaned, ext: "jpg", contentType: "image/jpeg" };
  if (kind === "png") return { bytes: cleaned, ext: "png", contentType: "image/png" };
  return { bytes: cleaned, ext: "webp", contentType: "image/webp" };
}
