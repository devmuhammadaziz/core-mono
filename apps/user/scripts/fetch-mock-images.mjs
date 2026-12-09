import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";

const KEY = process.env.PIXABAY_API_KEY;
if (!KEY) {
  console.error("Set PIXABAY_API_KEY before running.");
  process.exit(1);
}

const PUBLIC_DIR = path.resolve("public/mock");
const MANIFEST_PATH = path.resolve("src/lib/mock-images.json");
const CONCURRENCY = 5;
const MIN_WIDTH = 1000;

const JOBS = [
  { key: "living", queries: ["living room interior", "modern living room", "apartment interior"], count: 40 },
  { key: "bedroom", queries: ["bedroom interior", "modern bedroom"], count: 35 },
  { key: "kitchen", queries: ["modern kitchen interior", "kitchen apartment"], count: 30 },
  { key: "bathroom", queries: ["bathroom interior", "modern bathroom"], count: 20 },
  { key: "exterior", queries: ["apartment building", "modern residential building", "condominium building"], count: 25 },
  { key: "view", queries: ["balcony city view", "window city view"], count: 12 },
  { key: "skyline", queries: ["Astana", "Kazakhstan city", "Nur-Sultan"], count: 10 },
  { key: "city", queries: ["modern city skyline", "skyscrapers city"], count: 10 },
];

const usedIds = new Set();

async function searchPixabay(query) {
  const url = new URL("https://pixabay.com/api/");
  url.searchParams.set("key", KEY);
  url.searchParams.set("q", query);
  url.searchParams.set("image_type", "photo");
  url.searchParams.set("orientation", "horizontal");
  url.searchParams.set("safesearch", "true");
  url.searchParams.set("min_width", String(MIN_WIDTH));
  url.searchParams.set("per_page", "80");
  const res = await fetch(url);
  if (!res.ok) throw new Error(`Pixabay search failed (${res.status}) for "${query}"`);
  const json = await res.json();
  return json.hits;
}

async function downloadFile(src, filePath, attempts = 3) {
  for (let attempt = 1; attempt <= attempts; attempt++) {
    try {
      const res = await fetch(src);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      await writeFile(filePath, Buffer.from(await res.arrayBuffer()));
      return;
    } catch (error) {
      if (attempt === attempts) throw error;
      await new Promise((r) => setTimeout(r, 600 * attempt));
    }
  }
}

async function runPool(tasks, limit) {
  const queue = [...tasks];
  const workers = Array.from({ length: limit }, async () => {
    while (queue.length) await queue.shift()();
  });
  await Promise.all(workers);
}

const manifest = {};

for (const job of JOBS) {
  const dir = path.join(PUBLIC_DIR, job.key);
  await mkdir(dir, { recursive: true });

  const picked = [];
  for (const query of job.queries) {
    if (picked.length >= job.count) break;
    const hits = await searchPixabay(query);
    for (const hit of hits) {
      if (picked.length >= job.count) break;
      if (usedIds.has(hit.id)) continue;
      if (hit.imageWidth / hit.imageHeight < 1.2) continue;
      usedIds.add(hit.id);
      picked.push(hit);
    }
    await new Promise((r) => setTimeout(r, 700));
  }

  manifest[job.key] = [];
  const tasks = picked.map((hit, index) => async () => {
    const fileName = `${job.key}-${index + 1}.jpg`;
    await downloadFile(hit.largeImageURL, path.join(dir, fileName));
    manifest[job.key][index] = `/mock/${job.key}/${fileName}`;
  });
  await runPool(tasks, CONCURRENCY);
  manifest[job.key] = manifest[job.key].filter(Boolean);
  console.log(`${job.key}: ${manifest[job.key].length} photos`);
}

await mkdir(path.dirname(MANIFEST_PATH), { recursive: true });
await writeFile(MANIFEST_PATH, JSON.stringify(manifest, null, 2));
console.log(`Manifest written to ${MANIFEST_PATH}`);