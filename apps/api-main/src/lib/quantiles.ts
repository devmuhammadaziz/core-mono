function finiteSorted(samples: readonly number[]): number[] {
  return samples.filter((value) => Number.isFinite(value)).sort((left, right) => left - right);
}

/** Nearest-rank quantile. `samples` must already be sorted ascending. */
function quantileSorted(sorted: readonly number[], p: number): number {
  const size = sorted.length;
  if (size === 0) {
    return 0;
  }
  const first = sorted[0] ?? 0;
  const last = sorted[size - 1] ?? 0;
  if (p <= 0) {
    return first;
  }
  if (p >= 1) {
    return last;
  }
  const rank = Math.ceil(p * size);
  const index = Math.min(size - 1, Math.max(0, rank - 1));
  return sorted[index] ?? 0;
}

export function quantile(samples: readonly number[], p: number): number {
  if (!Number.isFinite(p) || p < 0 || p > 1) {
    throw new RangeError("quantile p must be between 0 and 1");
  }
  return quantileSorted(finiteSorted(samples), p);
}

export function latencyQuantiles(samples: readonly number[]): {
  p50: number;
  p95: number;
  p99: number;
} {
  const sorted = finiteSorted(samples);
  return {
    p50: quantileSorted(sorted, 0.5),
    p95: quantileSorted(sorted, 0.95),
    p99: quantileSorted(sorted, 0.99),
  };
}

function sampleAt(counts: readonly number[], bounds: readonly number[], index: number): number {
  let remaining = index;
  for (let bucket = 0; bucket < counts.length; bucket += 1) {
    const count = counts[bucket] ?? 0;
    if (remaining < count) {
      return bounds[bucket] ?? 0;
    }
    remaining -= count;
  }
  return bounds[bounds.length - 1] ?? 0;
}

/**
 * Nearest-rank quantile over a histogram. `counts[i]` is how many observations
 * fell in the bucket whose representative value is `bounds[i]` (upper edge,
 * with +Inf already replaced by a finite stand-in such as max latency).
 */
export function histogramQuantile(counts: readonly number[], bounds: readonly number[], p: number): number {
  if (!Number.isFinite(p) || p < 0 || p > 1) {
    throw new RangeError("quantile p must be between 0 and 1");
  }
  if (counts.length === 0 || counts.length !== bounds.length) {
    throw new RangeError("histogram counts and bounds must have the same non-zero length");
  }
  if (bounds.some((bound) => !Number.isFinite(bound))) {
    throw new RangeError("histogram bounds must be finite");
  }

  const safe = counts.map((count) => (Number.isFinite(count) && count > 0 ? Math.round(count) : 0));
  const size = safe.reduce((sum, count) => sum + count, 0);
  if (size === 0) {
    return 0;
  }
  if (p <= 0) {
    return sampleAt(safe, bounds, 0);
  }
  if (p >= 1) {
    return sampleAt(safe, bounds, size - 1);
  }
  const rank = Math.ceil(p * size);
  const index = Math.min(size - 1, Math.max(0, rank - 1));
  return sampleAt(safe, bounds, index);
}

export function histogramLatency(
  counts: readonly number[],
  bounds: readonly number[],
): { p50: number; p95: number; p99: number } {
  return {
    p50: histogramQuantile(counts, bounds, 0.5),
    p95: histogramQuantile(counts, bounds, 0.95),
    p99: histogramQuantile(counts, bounds, 0.99),
  };
}
