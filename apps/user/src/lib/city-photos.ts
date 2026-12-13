import type { CityId } from "@core/shared-types";

/** Real Wikimedia city photos — one distinct file per city (v2 busts Next image cache). */
export const CITY_TILES: Record<CityId, string> = {
  astana: "/cities/astana-v2.jpg",
  almaty: "/cities/almaty-v2.jpg",
  shymkent: "/cities/shymkent-v2.jpg",
  karaganda: "/cities/karaganda-v2.jpg",
  aktobe: "/cities/aktobe-v2.jpg",
  taraz: "/cities/taraz-v2.jpg",
  pavlodar: "/cities/pavlodar-v2.jpg",
  oskemen: "/cities/oskemen-v2.jpg",
  semey: "/cities/semey-v2.jpg",
  atyrau: "/cities/atyrau-v2.jpg",
  kostanay: "/cities/kostanay-v2.jpg",
  kyzylorda: "/cities/kyzylorda-v2.jpg",
  petropavl: "/cities/petropavl-v2.jpg",
  aktau: "/cities/aktau-v2.jpg",
  turkistan: "/cities/turkistan-v2.jpg",
  oral: "/cities/oral-v2.jpg",
};

/** First hero frame (Hazret Sultan) — used where a single cover is enough. */
export const HERO_PHOTO = "/hero/astana-1.jpg";

/** Five distinct Astana landmarks for the home hero crossfade. */
export const HERO_SLIDES = [
  "/hero/astana-1.jpg", // Hazret Sultan Mosque
  "/hero/astana-2.jpg", // Esil / Bayterek skyline
  "/hero/astana-3.jpg", // Khan Shatyr
  "/hero/astana-4.jpg", // Palace of Peace (pyramid)
  "/hero/astana-5.jpg", // Astana Opera
] as const;

export function cityTile(city: string): string {
  if (city in CITY_TILES) return CITY_TILES[city as CityId];
  return CITY_TILES.astana;
}

const CITY_POINT: Record<CityId, { lat: number; lng: number }> = {
  astana: { lat: 51.1694, lng: 71.4491 },
  almaty: { lat: 43.222, lng: 76.8512 },
  shymkent: { lat: 42.3417, lng: 69.5901 },
  karaganda: { lat: 49.8047, lng: 73.1094 },
  aktobe: { lat: 50.2839, lng: 57.167 },
  taraz: { lat: 42.9, lng: 71.3667 },
  pavlodar: { lat: 52.2873, lng: 76.9674 },
  oskemen: { lat: 49.9483, lng: 82.6278 },
  semey: { lat: 50.4111, lng: 80.2275 },
  atyrau: { lat: 47.0945, lng: 51.9238 },
  kostanay: { lat: 53.2144, lng: 63.6246 },
  kyzylorda: { lat: 44.8528, lng: 65.5092 },
  petropavl: { lat: 54.8728, lng: 69.143 },
  aktau: { lat: 43.6356, lng: 51.1689 },
  turkistan: { lat: 43.2973, lng: 68.2517 },
  oral: { lat: 51.2333, lng: 51.3667 },
};

export function cityPoint(city: string): { lat: number; lng: number } {
  if (city in CITY_POINT) return CITY_POINT[city as CityId];
  return CITY_POINT.astana;
}
