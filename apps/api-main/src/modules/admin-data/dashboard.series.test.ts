import { describe, expect, test } from "bun:test";
import { almatyDayKey, dashboardBounds, percentDelta, sparkline } from "./dashboard.series";

describe("dashboard series", () => {
  test("labels instants in Asia/Almaty", () => {
    expect(almatyDayKey(new Date("2026-12-09T18:30:00.000Z"))).toBe("2026-12-09");
    expect(almatyDayKey(new Date("2026-12-09T19:30:00.000Z"))).toBe("2026-12-10");
  });

  test("a 7 day window covers the boundary calendar days", () => {
    const bounds = dashboardBounds("7d", new Date("2026-12-09T12:00:00.000Z"));
    expect(bounds.days[0]).toBe(almatyDayKey(bounds.from));
    expect(bounds.days.at(-1)).toBe("2026-12-09");
    expect(bounds.previousFrom.getTime()).toBe(bounds.from.getTime() - 7 * 86_400_000);
  });

  test("deltas and empty sparklines stay numeric", () => {
    expect(percentDelta(10, 5)).toBe(100);
    expect(percentDelta(0, 0)).toBe(0);
    expect(percentDelta(3, 0)).toBe(100);
    expect(sparkline(["2026-12-01", "2026-12-02"], new Map([["2026-12-02", 4]]))).toEqual([0, 4]);
  });
});
