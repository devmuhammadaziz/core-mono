import { randomBytes } from "node:crypto";
import { almatyDateKey } from "../health/health.time";
import { TelemetrySaltModel } from "../../models/TelemetrySalt";
import { saltIsCurrent } from "./telemetry.policy";

let cached: { day: string; salt: string } | null = null;

export function clearDailySaltCache(): void {
  cached = null;
}

function isDuplicateKey(error: unknown): boolean {
  return typeof error === "object" && error !== null && "code" in error && (error as { code?: unknown }).code === 11000;
}

function saltValue(doc: unknown): string {
  if (!doc || typeof doc !== "object") return "";
  const salt = (doc as { salt?: unknown }).salt;
  return typeof salt === "string" ? salt : "";
}

function readActiveSalt(doc: unknown, now: Date): string | null {
  if (!doc || typeof doc !== "object") return null;
  const row = doc as { salt?: unknown; createdAt?: unknown };
  if (typeof row.salt !== "string" || !row.createdAt) return null;
  const createdAt = row.createdAt instanceof Date ? row.createdAt : new Date(String(row.createdAt));
  if (Number.isNaN(createdAt.getTime()) || !saltIsCurrent(createdAt, now)) return null;
  return row.salt;
}

export async function currentDailySalt(now = new Date()): Promise<string> {
  const day = almatyDateKey(now);
  if (cached?.day === day) return cached.salt;

  const active: unknown = await TelemetrySaltModel.findOne({ active: true }).lean();
  const current = readActiveSalt(active, now);
  if (current) {
    cached = { day, salt: current };
    return current;
  }

  await TelemetrySaltModel.deleteMany({});
  const salt = randomBytes(32).toString("hex");
  try {
    await TelemetrySaltModel.create({ salt, active: true, createdAt: now });
  } catch (error) {
    if (!isDuplicateKey(error)) throw error;
    const winner: unknown = await TelemetrySaltModel.findOne({ active: true }).lean();
    const recovered = readActiveSalt(winner, now) || saltValue(winner);
    if (!recovered) throw error;
    cached = { day, salt: recovered };
    return recovered;
  }

  cached = { day, salt };
  return salt;
}
