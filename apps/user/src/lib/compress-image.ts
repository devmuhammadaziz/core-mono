/** Client-side resize/compress to ~800px JPEG/WebP data URL. */
export async function compressImage(file: File, maxSize = 800, quality = 0.7): Promise<string> {
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, maxSize / Math.max(bitmap.width, bitmap.height));
  const width = Math.max(1, Math.round(bitmap.width * scale));
  const height = Math.max(1, Math.round(bitmap.height * scale));
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("CANVAS");
  ctx.drawImage(bitmap, 0, 0, width, height);
  const type = file.type.includes("png") ? "image/webp" : "image/jpeg";
  return canvas.toDataURL(type, quality);
}
