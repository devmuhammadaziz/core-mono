import { readdir, writeFile } from "node:fs/promises";
import path from "node:path";

const PUBLIC_DIR = path.resolve("public/mock");
const MANIFEST_PATH = path.resolve("src/lib/mock-images.json");

const entries = await readdir(PUBLIC_DIR, { withFileTypes: true });
const manifest = {};

for (const entry of entries) {
  if (!entry.isDirectory()) continue;
  const files = (await readdir(path.join(PUBLIC_DIR, entry.name)))
    .filter((file) => /\.(jpe?g|png|webp)$/i.test(file))
    .sort((a, b) => a.localeCompare(b, undefined, { numeric: true }));
  manifest[entry.name] = files.map((file) => `/mock/${entry.name}/${file}`);
  console.log(`${entry.name}: ${files.length} photos`);
}

await writeFile(MANIFEST_PATH, JSON.stringify(manifest, null, 2));
console.log(`Manifest rebuilt: ${MANIFEST_PATH}`);