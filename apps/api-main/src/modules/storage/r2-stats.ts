import { StorageStatsDailyModel } from "../../models/StorageStatsDaily";

type Counters = {
  classA: number;
  classB: number;
  puts: number;
  photos: number;
  deletes: number;
  heads: number;
  gets: number;
  errors: number;
  bytesUploaded: number;
  latencySumMs: number;
  latencyCount: number;
  latencyBucketMs: number[];
};

function empty(): Counters {
  return {
    classA: 0,
    classB: 0,
    puts: 0,
    photos: 0,
    deletes: 0,
    heads: 0,
    gets: 0,
    errors: 0,
    bytesUploaded: 0,
    latencySumMs: 0,
    latencyCount: 0,
    latencyBucketMs: [],
  };
}

let buffer = empty();
let flushTimer: ReturnType<typeof setInterval> | null = null;
const recentFailures: Array<{ at: Date; op: string; key?: string; error: string }> = [];

export type R2OpClass = "A" | "B";

export function recordR2Op(input: {
  op: string;
  class: R2OpClass;
  ok: boolean;
  latencyMs: number;
  bytes?: number;
  key?: string;
  error?: string;
}): void {
  if (input.class === "A") buffer.classA += 1;
  else buffer.classB += 1;

  const name = input.op.toLowerCase();
  if (name.includes("put")) buffer.puts += 1;
  if (name.includes("delete")) buffer.deletes += 1;
  if (name.includes("head")) buffer.heads += 1;
  if (name.includes("get")) buffer.gets += 1;
  if (!input.ok) {
    buffer.errors += 1;
    recentFailures.unshift({
      at: new Date(),
      op: input.op,
      key: input.key?.slice(0, 200),
      error: (input.error ?? "error").slice(0, 400),
    });
    if (recentFailures.length > 100) recentFailures.pop();
  }
  if (input.bytes && input.bytes > 0) buffer.bytesUploaded += input.bytes;
  buffer.latencySumMs += input.latencyMs;
  buffer.latencyCount += 1;
  buffer.latencyBucketMs.push(input.latencyMs);
  if (buffer.latencyBucketMs.length > 500) buffer.latencyBucketMs.shift();
}

/** Count one user-facing photo (not each R2 variant put). */
export function recordPhotoUpload(): void {
  buffer.photos += 1;
}

export function getRecentFailures(limit = 50) {
  return recentFailures.slice(0, limit);
}

export function startStatsFlusher(): void {
  if (flushTimer) return;
  flushTimer = setInterval(() => {
    void flushStats().catch(() => undefined);
  }, 10_000);
  if (typeof flushTimer === "object" && "unref" in flushTimer) {
    flushTimer.unref();
  }
}

export async function flushStats(): Promise<void> {
  if (
    buffer.classA === 0 &&
    buffer.classB === 0 &&
    buffer.errors === 0 &&
    buffer.puts === 0 &&
    buffer.photos === 0 &&
    buffer.deletes === 0 &&
    buffer.heads === 0 &&
    buffer.gets === 0
  ) {
    return;
  }
  const snap = buffer;
  buffer = empty();
  const day = new Date();
  day.setUTCHours(0, 0, 0, 0);
  const sorted = [...snap.latencyBucketMs].sort((a, b) => a - b);
  const p50 = sorted.length ? sorted[Math.floor(sorted.length * 0.5)]! : 0;
  const p95 = sorted.length ? sorted[Math.floor(sorted.length * 0.95)]! : 0;

  await StorageStatsDailyModel.updateOne(
    { day },
    {
      $inc: {
        classA: snap.classA,
        classB: snap.classB,
        puts: snap.puts,
        photos: snap.photos,
        deletes: snap.deletes,
        heads: snap.heads,
        gets: snap.gets,
        errorCount: snap.errors,
        bytesUploaded: snap.bytesUploaded,
        latencySumMs: snap.latencySumMs,
        latencyCount: snap.latencyCount,
      },
      $set: {
        latencyP50Ms: p50,
        latencyP95Ms: p95,
        updatedAt: new Date(),
      },
      $setOnInsert: { day },
    },
    { upsert: true },
  );
}
