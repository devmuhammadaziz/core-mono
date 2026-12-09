import { describe, expect, test } from "bun:test";
import { sanitizeImage } from "./image-bytes";
import { safeListingFile } from "./media.paths";

function pngChunk(type: string, data: Uint8Array): Uint8Array {
  const out = new Uint8Array(12 + data.length);
  const view = new DataView(out.buffer);
  view.setUint32(0, data.length);
  out.set(new TextEncoder().encode(type), 4);
  out.set(data, 8);
  return out;
}

describe("sanitizeImage", () => {
  test("drops JPEG EXIF and keeps the scan", () => {
    const app1 = Uint8Array.of(0xff, 0xe1, 0x00, 0x08, 0x45, 0x78, 0x69, 0x66, 0x00, 0x00);
    const sos = Uint8Array.of(0xff, 0xda, 0x00, 0x02, 0xff, 0xd9);
    const input = new Uint8Array(2 + app1.length + sos.length);
    input.set([0xff, 0xd8], 0);
    input.set(app1, 2);
    input.set(sos, 2 + app1.length);
    const cleaned = sanitizeImage(input);
    expect(cleaned?.ext).toBe("jpg");
    const text = new TextDecoder().decode(cleaned?.bytes ?? new Uint8Array());
    expect(text.includes("Exif")).toBe(false);
    expect(cleaned?.bytes[0]).toBe(0xff);
    expect(cleaned?.bytes[1]).toBe(0xd8);
  });

  test("drops PNG text chunks", () => {
    const sig = Uint8Array.of(0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a);
    const ihdr = pngChunk("IHDR", new Uint8Array(13));
    const text = pngChunk("tEXt", new TextEncoder().encode("Comment secret"));
    const idat = pngChunk("IDAT", Uint8Array.of(1));
    const iend = pngChunk("IEND", new Uint8Array());
    const parts = [sig, ihdr, text, idat, iend];
    const input = new Uint8Array(parts.reduce((n, part) => n + part.length, 0));
    let offset = 0;
    for (const part of parts) {
      input.set(part, offset);
      offset += part.length;
    }
    const cleaned = sanitizeImage(input);
    const decoded = new TextDecoder().decode(cleaned?.bytes ?? new Uint8Array());
    expect(cleaned?.ext).toBe("png");
    expect(decoded.includes("Comment secret")).toBe(false);
    expect(decoded.includes("IHDR")).toBe(true);
    expect(decoded.includes("IDAT")).toBe(true);
  });
});

describe("safeListingFile", () => {
  test("stays inside the listing directory", () => {
    const id = "a".repeat(24);
    const file = safeListingFile("/tmp/storage", id, 1, "png");
    expect(file?.endsWith(`/listings/${id}/1.png`)).toBe(true);
    expect(safeListingFile("/tmp/storage", "../etc/passwd", 0, "jpg")).toBeNull();
    expect(safeListingFile("/tmp/storage", id, 20, "jpg")).toBeNull();
  });
});
