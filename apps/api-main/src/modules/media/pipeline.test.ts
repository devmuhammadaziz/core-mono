import { describe, expect, test } from "bun:test";
import sharp from "sharp";
import { processListingImage } from "./pipeline";

async function tinyJpeg(): Promise<Uint8Array> {
  const buf = await sharp({
    create: {
      width: 80,
      height: 60,
      channels: 3,
      background: { r: 40, g: 90, b: 200 },
    },
  })
    .jpeg()
    .toBuffer();
  return new Uint8Array(buf);
}

describe("processListingImage", () => {
  test("rejects non-image bytes", async () => {
    await expect(processListingImage(new Uint8Array([1, 2, 3, 4]))).rejects.toMatchObject({
      status: 415,
    });
  });

  test("generates three webp variants and blurDataUrl", async () => {
    const processed = await processListingImage(await tinyJpeg());
    expect(processed.variants).toHaveLength(3);
    expect(processed.variants.map((v) => v.keySuffix).sort()).toEqual(["card", "full", "thumb"]);
    expect(processed.blurDataUrl.startsWith("data:image/webp;base64,")).toBe(true);
    expect(processed.mime).toBe("image/webp");
    for (const v of processed.variants) {
      expect(v.bytes.byteLength).toBeGreaterThan(20);
      const meta = await sharp(v.bytes).metadata();
      expect(meta.format).toBe("webp");
    }
  });
});
