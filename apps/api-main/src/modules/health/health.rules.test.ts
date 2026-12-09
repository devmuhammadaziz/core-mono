import { describe, expect, test } from "bun:test";
import { BOT_STALE_MS, TELEGRAM_ERROR_WINDOW_MS } from "./health.constants";
import { botServiceSamples } from "./health.bot-samples";
import {
  classifyAccess,
  classifyHost,
  classifyHttpProbe,
  classifyLatency,
  classifyTelegramApi,
  classifyTelegramBot,
  incidentAction,
  toStoredStatus,
  worstLevel,
} from "./health.rules";
import { recentDateKeys, uptimePercent } from "./health.time";
import type { HeartbeatSnapshot } from "./health.types";

const now = Date.parse("2026-12-09T12:00:00.000Z");

function beat(overrides: Partial<HeartbeatSnapshot> = {}): HeartbeatSnapshot {
  return {
    version: "1.0.0",
    startedAt: "2026-12-09T11:00:00.000Z",
    pollingOk: true,
    lastUpdateAt: "2026-12-09T11:59:00.000Z",
    updatesLastMinute: 4,
    errorsLastMinute: 0,
    apiLatencyAvgMs: 40,
    jobQueueDepth: 0,
    lastTelegramOkAt: "2026-12-09T11:59:30.000Z",
    lastTelegramError: null,
    lastTelegramErrorAt: null,
    channelAdmin: true,
    groupOk: true,
    fsmStorage: "memory",
    receivedAt: "2026-12-09T11:59:50.000Z",
    ...overrides,
  };
}

describe("health status rules", () => {
  test("failed checks are down and slow checks are degraded", () => {
    expect(classifyLatency({ failed: true, latencyMs: 10, highMs: 100 })).toBe("down");
    expect(classifyLatency({ failed: false, latencyMs: 100, highMs: 100 })).toBe("operational");
    expect(classifyLatency({ failed: false, latencyMs: 101, highMs: 100 })).toBe("degraded");
    expect(classifyHttpProbe({ failed: false, explicitDegraded: true, latencyMs: 20, highMs: 1500 })).toBe("degraded");
  });

  test("a missing or stale bot heartbeat is down, and six errors is degraded", () => {
    expect(classifyTelegramBot({ heartbeatAgeMs: null, pollingOk: true, errorsLastMinute: 0 })).toBe("down");
    expect(classifyTelegramBot({ heartbeatAgeMs: BOT_STALE_MS + 1, pollingOk: true, errorsLastMinute: 0 })).toBe("down");
    expect(classifyTelegramBot({ heartbeatAgeMs: 1_000, pollingOk: false, errorsLastMinute: 0 })).toBe("down");
    expect(classifyTelegramBot({ heartbeatAgeMs: 1_000, pollingOk: true, errorsLastMinute: 5 })).toBe("operational");
    expect(classifyTelegramBot({ heartbeatAgeMs: 1_000, pollingOk: true, errorsLastMinute: 6 })).toBe("degraded");
  });

  test("telegram errors inside five minutes and a missing channel admin are degraded", () => {
    expect(
      classifyTelegramApi({ heartbeatAgeMs: 1_000, errorAgeMs: TELEGRAM_ERROR_WINDOW_MS, apiLatencyAvgMs: 10 }),
    ).toBe("degraded");
    expect(
      classifyTelegramApi({ heartbeatAgeMs: 1_000, errorAgeMs: TELEGRAM_ERROR_WINDOW_MS + 1, apiLatencyAvgMs: 10 }),
    ).toBe("operational");
    expect(classifyTelegramApi({ heartbeatAgeMs: null, errorAgeMs: null, apiLatencyAvgMs: 10 })).toBe("down");
    expect(classifyAccess({ heartbeatAgeMs: 1_000, ok: false })).toBe("degraded");
    expect(classifyAccess({ heartbeatAgeMs: BOT_STALE_MS + 1, ok: false })).toBe("down");
  });

  test("host pressure is degraded and a missing disk reading is not a failure", () => {
    expect(
      classifyHost({ failed: false, load1: 1, cpuCount: 4, memoryUsedRatio: 0.4, diskFreeRatio: null }),
    ).toBe("operational");
    expect(
      classifyHost({ failed: false, load1: 8, cpuCount: 4, memoryUsedRatio: 0.4, diskFreeRatio: 0.5 }),
    ).toBe("degraded");
    expect(
      classifyHost({ failed: false, load1: 0.2, cpuCount: 4, memoryUsedRatio: 0.95, diskFreeRatio: 0.5 }),
    ).toBe("degraded");
    expect(
      classifyHost({ failed: false, load1: 0.2, cpuCount: 4, memoryUsedRatio: 0.4, diskFreeRatio: 0.05 }),
    ).toBe("degraded");
    expect(classifyHost({ failed: true, load1: 0, cpuCount: 4, memoryUsedRatio: 0.1, diskFreeRatio: 0.5 })).toBe("down");
  });

  test("incidents open, update, and resolve only on a real transition", () => {
    expect(incidentAction("operational", null)).toBe("none");
    expect(incidentAction("down", null)).toBe("open");
    expect(incidentAction("degraded", "medium")).toBe("none");
    expect(incidentAction("down", "medium")).toBe("update");
    expect(incidentAction("operational", "critical")).toBe("resolve");
    expect(toStoredStatus("operational")).toBe("ok");
    expect(worstLevel(["operational", "degraded", "down"])).toBe("down");
  });

  test("bot samples follow the same rules", () => {
    const fresh = botServiceSamples(beat({ channelAdmin: false, errorsLastMinute: 6 }), now);
    expect(fresh.find((sample) => sample.service === "telegram_bot")?.status).toBe("degraded");
    expect(fresh.find((sample) => sample.service === "channel_access")?.status).toBe("degraded");
    expect(fresh.find((sample) => sample.service === "admin_group_access")?.status).toBe("operational");
    const stale = botServiceSamples(beat({ receivedAt: "2026-12-09T11:00:00.000Z" }), now);
    expect(stale.every((sample) => sample.status === "down")).toBe(true);
    expect(botServiceSamples(null, now).every((sample) => sample.status === "down")).toBe(true);
  });
});

describe("uptime days", () => {
  test("builds 90 Asia/Almaty dates ending today", () => {
    const keys = recentDateKeys(new Date("2026-12-09T20:30:00.000Z"), 90);
    expect(keys).toHaveLength(90);
    expect(keys[0]).toBe("2026-09-12");
    expect(keys[89]).toBe("2026-12-10");
    expect(uptimePercent(3, 4)).toBe(75);
    expect(uptimePercent(0, 0)).toBeNull();
  });
});
