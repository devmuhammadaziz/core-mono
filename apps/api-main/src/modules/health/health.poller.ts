import { HealthSampleModel } from "../../models/HealthSample";
import { HEALTH_INTERVAL_MS, HEALTH_SERVICES } from "./health.constants";
import { safeDetails } from "./health.details";
import { collectHealth } from "./health.probe";
import { toStoredStatus } from "./health.rules";
import { setHealthSnapshot } from "./health.state";
import { applyTransitions } from "./health.transitions";
import type { HealthSnapshot, ServiceSample } from "./health.types";
import { hydrateHeartbeat } from "./heartbeat.service";

let timer: ReturnType<typeof setInterval> | null = null;
let tail: Promise<void> = Promise.resolve();

export function startHealthPoller(): void {
  if (timer) return;
  void runHealthCheck().catch(() => {
    console.error("[health] initial sample failed");
  });
  timer = setInterval(() => {
    void runHealthCheck().catch(() => {
      console.error("[health] sample failed");
    });
  }, HEALTH_INTERVAL_MS);
  if (typeof timer.unref === "function") timer.unref();
  console.log("[health] poller started");
}

export function runHealthCheck(): Promise<HealthSnapshot> {
  const run = tail.then(sampleOnce, sampleOnce);
  tail = run.then(
    () => undefined,
    () => undefined,
  );
  return run;
}

async function sampleOnce(): Promise<HealthSnapshot> {
  await hydrateHeartbeat();
  const checkedAt = new Date();
  const collected = await collectHealth(checkedAt.getTime());
  const samples = orderSamples(collected.samples);
  try {
    await HealthSampleModel.insertMany(samples.map((sample) => toDocument(sample, checkedAt, collected.database)), {
      ordered: false,
    });
  } catch (error) {
    const name = error instanceof Error ? error.name : "Error";
    console.error(`[health] failed to store samples: ${name}`);
  }
  await applyTransitions(samples);
  const snapshot: HealthSnapshot = {
    checkedAt: checkedAt.toISOString(),
    database: collected.database,
    services: samples,
    host: collected.host,
    bot: collected.bot,
  };
  setHealthSnapshot(snapshot);
  return snapshot;
}

function orderSamples(samples: readonly ServiceSample[]): ServiceSample[] {
  const byName = new Map(samples.map((sample) => [sample.service, sample]));
  return HEALTH_SERVICES.map((service) => {
    const sample = byName.get(service);
    if (!sample) {
      return {
        service,
        status: "down" as const,
        latencyMs: null,
        detail: "check missing",
        details: {},
      };
    }
    return sample;
  });
}

function toDocument(sample: ServiceSample, at: Date, database: "connected" | "disconnected") {
  const doc: {
    at: Date;
    service: ServiceSample["service"];
    status: "ok" | "degraded" | "down";
    database: "connected" | "disconnected";
    latencyMs?: number;
    botOk?: boolean;
    details: Record<string, unknown>;
  } = {
    at,
    service: sample.service,
    status: toStoredStatus(sample.status),
    database: sample.service === "mongodb" ? (sample.status === "down" ? "disconnected" : "connected") : database,
    details: safeDetails({ line: sample.detail, ...sample.details }),
  };
  if (sample.latencyMs !== null && Number.isFinite(sample.latencyMs)) {
    doc.latencyMs = Math.max(0, Math.round(sample.latencyMs));
  }
  if (sample.service === "telegram_bot") doc.botOk = sample.status !== "down";
  return doc;
}
