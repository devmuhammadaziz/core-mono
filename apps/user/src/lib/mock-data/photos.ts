import type { District } from "@core/shared-types";
import images from "../mock-images.json";
import { type mulberry32 } from "./prng";

type Rng = ReturnType<typeof mulberry32>;

function pickModulo(pool: string[], index: number, used: Set<string>): string | null {
  if (!pool.length) return null;
  for (let i = 0; i < pool.length; i++) {
    const photo = pool[(index + i) % pool.length]!;
    if (!used.has(photo)) return photo;
  }
  return null;
}

export function heroPhoto(): string {
  return images.skyline[0] ?? images.city[0] ?? "/mock/skyline/skyline-1.jpg";
}

export function districtPhoto(district: District, index: number): string {
  const pool = [...images.skyline.slice(1), ...images.city, ...images.exterior];
  return pool[index % pool.length] ?? heroPhoto();
}

/**
 * Photo order: living OR exterior first, then bedroom, kitchen, bathroom, view.
 * Exterior only as FIRST or LAST — never in the middle.
 * Deterministic via modulo indexing; never repeats within a listing.
 */
export function listingPhotos(rng: Rng, count: number): string[] {
  const n = Math.min(10, Math.max(6, count));
  const used = new Set<string>();
  const result: string[] = [];
  const seed = Math.floor(rng() * 10_000);

  const exteriorFirst = rng() < 0.35;
  const coverPool = exteriorFirst ? images.exterior : images.living;
  const cover = pickModulo(coverPool, seed, used) ?? pickModulo(images.living, seed, used);
  if (cover) {
    used.add(cover);
    result.push(cover);
  }

  const midRoles = [
    images.bedroom,
    images.kitchen,
    images.bathroom,
    images.view,
    images.living,
    images.bedroom,
    images.kitchen,
    images.view,
  ];

  let roleIndex = 0;
  while (result.length < n - (exteriorFirst ? 0 : 1) && roleIndex < midRoles.length * 2) {
    const pool = midRoles[roleIndex % midRoles.length]!;
    const photo = pickModulo(pool, seed + roleIndex + result.length, used);
    roleIndex += 1;
    if (!photo) continue;
    used.add(photo);
    result.push(photo);
  }

  if (!exteriorFirst && result.length < n) {
    const exterior = pickModulo(images.exterior, seed + 99, used);
    if (exterior) {
      used.add(exterior);
      result.push(exterior);
    }
  }

  while (result.length < n) {
    const fillers = [...images.living, ...images.bedroom, ...images.kitchen, ...images.bathroom, ...images.view];
    const photo = pickModulo(fillers, seed + result.length * 7, used);
    if (!photo) break;
    used.add(photo);
    result.push(photo);
  }

  return result.slice(0, n);
}
