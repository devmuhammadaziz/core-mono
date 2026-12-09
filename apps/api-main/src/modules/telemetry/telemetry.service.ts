import { TelemetryEventModel } from "../../models/TelemetryEvent";
import { toBotStoredEvent, toStoredEvent, type BotEventInput, type CollectEventInput, type StoredTelemetry } from "./telemetry.map";
import { visitorId } from "./telemetry.policy";
import { currentDailySalt } from "./telemetry.salt";

async function insertTelemetry(docs: StoredTelemetry[]): Promise<number> {
  if (docs.length === 0) return 0;
  await TelemetryEventModel.insertMany(docs, { ordered: false });
  return docs.length;
}

export async function collectTelemetry(
  events: CollectEventInput[],
  ip: string,
  userAgent: string,
  now = new Date(),
): Promise<number> {
  const salt = await currentDailySalt(now);
  const anonymousId = visitorId(salt, ip, userAgent);
  const docs = events.map((event) => toStoredEvent(event, anonymousId, now));
  return insertTelemetry(docs);
}

export async function collectBotEvents(events: BotEventInput[], now = new Date()): Promise<number> {
  const docs = events.map((event) => toBotStoredEvent(event, now));
  return insertTelemetry(docs);
}
