import path from "node:path";
import type { ImageExt } from "./image-bytes";

const ID = /^[a-fA-F0-9]{24}$/;

export function safeListingFile(
  storageDir: string,
  id: string,
  index: number,
  ext: ImageExt,
): string | null {
  if (!ID.test(id) || !Number.isInteger(index) || index < 0 || index > 11) return null;
  if (ext !== "jpg" && ext !== "png" && ext !== "webp") return null;
  const root = path.resolve(storageDir);
  const file = path.resolve(root, "listings", id, `${index}.${ext}`);
  const relative = path.relative(root, file);
  if (relative.startsWith("..") || path.isAbsolute(relative)) return null;
  return file;
}
