import sharp from "sharp";
import { ApiError } from "../../lib/api-error";
import { env } from "../../config/env";

export type ProcessedVariant = {
  keySuffix: "thumb" | "card" | "full";
  width: number;
  height: number;
  bytes: Buffer;
};

export type ProcessedImage = {
  mime: "image/webp";
  originalBytes: number;
  blurDataUrl: string;
  variants: ProcessedVariant[];
};

const ALLOWED = new Set(["jpeg", "png", "webp"]);
const MAX_PIXELS = 40_000_000;

function maxBytes(): number {
  return env.MEDIA_MAX_FILE_MB * 1024 * 1024;
}

export async function processListingImage(input: Uint8Array): Promise<ProcessedImage> {
  if (input.byteLength <= 0 || input.byteLength > maxBytes()) {
    throw new ApiError(413, "FILE_TOO_LARGE", `Image must be at most ${env.MEDIA_MAX_FILE_MB}MB`);
  }

  let meta;
  try {
    meta = await sharp(input, { failOn: "error" }).metadata();
  } catch {
    throw new ApiError(415, "UNSUPPORTED_MEDIA", "Image must be jpeg, png, or webp");
  }

  const format = meta.format;
  if (!format || !ALLOWED.has(format)) {
    throw new ApiError(415, "UNSUPPORTED_MEDIA", "Image must be jpeg, png, or webp");
  }

  const w = meta.width ?? 0;
  const h = meta.height ?? 0;
  if (w * h > MAX_PIXELS) {
    throw new ApiError(413, "IMAGE_TOO_LARGE", "Image dimensions are too large");
  }

  const base = sharp(input, { failOn: "error" }).rotate().toColourspace("srgb");

  async function variant(maxWidth: number, suffix: ProcessedVariant["keySuffix"]): Promise<ProcessedVariant> {
    const buf = await base
      .clone()
      .resize({
        width: maxWidth,
        withoutEnlargement: true,
        fit: "inside",
      })
      .webp({ quality: 80, effort: 4 })
      .toBuffer({ resolveWithObject: true });
    return {
      keySuffix: suffix,
      width: buf.info.width,
      height: buf.info.height,
      bytes: buf.data,
    };
  }

  const [thumb, card, full, blur] = await Promise.all([
    variant(320, "thumb"),
    variant(640, "card"),
    variant(1600, "full"),
    base
      .clone()
      .resize({ width: 24, withoutEnlargement: true })
      .webp({ quality: 40 })
      .toBuffer(),
  ]);

  return {
    mime: "image/webp",
    originalBytes: input.byteLength,
    blurDataUrl: `data:image/webp;base64,${blur.toString("base64")}`,
    variants: [thumb, card, full],
  };
}
