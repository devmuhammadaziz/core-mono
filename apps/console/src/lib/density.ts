export type Density = "comfortable" | "compact";

const KEY = "jayla-console-density";

export function readDensity(): Density {
  if (typeof window === "undefined") return "comfortable";
  return window.localStorage.getItem(KEY) === "compact" ? "compact" : "comfortable";
}

export function writeDensity(density: Density): void {
  window.localStorage.setItem(KEY, density);
  document.documentElement.dataset.density = density;
}
