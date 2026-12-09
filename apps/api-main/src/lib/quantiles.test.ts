import { describe, expect, test } from "bun:test";
import { histogramQuantile, latencyQuantiles, quantile } from "./quantiles";

describe("quantile", () => {
  test("uses nearest rank on an unsorted sample", () => {
    const samples = [10, 1, 2, 3, 4, 5, 6, 7, 8, 9];
    expect(quantile(samples, 0.5)).toBe(5);
    expect(quantile(samples, 0.95)).toBe(10);
    expect(quantile(samples, 1)).toBe(10);
    expect(quantile(samples, 0)).toBe(1);
  });

  test("returns 0 for an empty sample and the only value for a single point", () => {
    expect(quantile([], 0.99)).toBe(0);
    expect(quantile([42, Number.NaN], 0.5)).toBe(42);
  });

  test("rejects a probability outside 0..1", () => {
    expect(() => quantile([1, 2], 1.1)).toThrow(RangeError);
  });
});

describe("latencyQuantiles", () => {
  test("returns p50, p95 and p99 from one sorted pass", () => {
    const samples = [5, 15, 25, 35, 45, 55, 65, 75, 85, 95];
    expect(latencyQuantiles(samples)).toEqual({ p50: 45, p95: 95, p99: 95 });
  });
});

describe("histogramQuantile", () => {
  test("matches nearest-rank on bucket upper bounds", () => {
    const bounds = [25, 50, 100, 250, 500, 1000, 2500, 4000];
    const counts = [2, 2, 1, 2, 1, 1, 0, 1];
    const samples = bounds.flatMap((bound, index) => Array<number>(counts[index] ?? 0).fill(bound));
    expect(histogramQuantile(counts, bounds, 0.5)).toBe(quantile(samples, 0.5));
    expect(histogramQuantile(counts, bounds, 0.95)).toBe(quantile(samples, 0.95));
    expect(histogramQuantile(counts, bounds, 0.99)).toBe(quantile(samples, 0.99));
    expect(histogramQuantile([0, 0, 0, 0, 0, 0, 0, 0], bounds, 0.99)).toBe(0);
  });
});
