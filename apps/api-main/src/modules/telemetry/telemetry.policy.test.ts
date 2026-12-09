import { describe, expect, test } from "bun:test";
import { ApiError } from "../../lib/api-error";
import {
  clampEventTime,
  contentLengthTooLarge,
  isBotUserAgent,
  isDoNotTrack,
  originAllowed,
  payloadTooLarge,
  readClientAddress,
  saltIsCurrent,
  SlidingWindowLimiter,
  telegramVisitorId,
  visitorId,
} from "./telemetry.policy";
import { toBotStoredEvent, toStoredEvent } from "./telemetry.map";

const BROWSER =
  "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36";

describe("telemetry policy", () => {
  test("hashes a visitor id without keeping the raw ip", () => {
    const ip = "203.0.113.10";
    const id = visitorId("daily-salt", ip, BROWSER);
    expect(id).toHaveLength(16);
    expect(id).toMatch(/^[0-9a-f]{16}$/);
    expect(id.includes(ip)).toBe(false);
    expect(visitorId("daily-salt", ip, BROWSER)).toBe(id);
    expect(visitorId("other-salt", ip, BROWSER)).not.toBe(id);
    expect(visitorId("daily-salt", "198.51.100.8", BROWSER)).not.toBe(id);
  });

  test("hashes telegram ids without storing the number", () => {
    const id = telegramVisitorId(424242);
    expect(id).toHaveLength(16);
    expect(id.includes("424242")).toBe(false);
    expect(telegramVisitorId(424242)).toBe(id);
  });

  test("rotates the salt at Asia/Almaty midnight", () => {
    const morning = new Date("2026-12-08T10:00:00.000Z");
    const beforeMidnight = new Date("2026-12-08T18:59:00.000Z");
    const midnight = new Date("2026-12-08T19:00:00.000Z");
    expect(saltIsCurrent(morning, beforeMidnight)).toBe(true);
    expect(saltIsCurrent(morning, midnight)).toBe(false);
  });

  test("ignores bots and honors DNT", () => {
    expect(isBotUserAgent("")).toBe(true);
    expect(isBotUserAgent("curl/8.7.1")).toBe(true);
    expect(isBotUserAgent("Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)")).toBe(true);
    expect(isBotUserAgent(BROWSER)).toBe(false);
    expect(isDoNotTrack("1")).toBe(true);
    expect(isDoNotTrack("0")).toBe(false);
    expect(isDoNotTrack(null)).toBe(false);
  });

  test("allows only the user origin and rejects oversized bodies", () => {
    expect(originAllowed(null, "http://localhost:3000")).toBe(true);
    expect(originAllowed("http://localhost:3000", "http://localhost:3000")).toBe(true);
    expect(originAllowed("http://localhost:4000", "http://localhost:3000")).toBe(false);
    expect(contentLengthTooLarge("8192")).toBe(false);
    expect(contentLengthTooLarge("8193")).toBe(true);
    expect(payloadTooLarge("x".repeat(8192))).toBe(false);
    expect(payloadTooLarge("x".repeat(8193))).toBe(true);
  });

  test("normalizes the client address and never returns a blank value", () => {
    expect(readClientAddress("::ffff:10.1.2.3")).toBe("10.1.2.3");
    expect(readClientAddress(undefined)).toBe("unknown");
    expect(readClientAddress("a".repeat(80))).toBe("unknown");
  });

  test("limits an ip to 60 events per minute", () => {
    const limiter = new SlidingWindowLimiter(60, 60_000);
    for (let index = 0; index < 60; index += 1) {
      expect(limiter.allow("203.0.113.10", 1_000)).toBe(true);
    }
    expect(limiter.allow("203.0.113.10", 1_000)).toBe(false);
    expect(limiter.allow("203.0.113.10", 61_001)).toBe(true);
    expect(limiter.allow("198.51.100.4", 1_000)).toBe(true);
  });

  test("clamps event timestamps into the retention window", () => {
    const now = new Date("2026-12-09T12:00:00.000Z");
    expect(clampEventTime(new Date("2026-12-09T12:02:00.000Z"), now)).toEqual(now);
    const ancient = clampEventTime(new Date("2020-01-01T00:00:00.000Z"), now);
    expect(ancient.toISOString()).toBe("2026-06-12T12:00:00.000Z");
  });
});

describe("telemetry documents", () => {
  test("stores pageviews without the raw ip or referrer query", () => {
    const ip = "203.0.113.44";
    const doc = toStoredEvent(
      {
        type: "pageview",
        path: "/listings?token=secret",
        referrer: "https://google.com/search?q=secret",
        locale: "ru",
        device: "mobile",
      },
      "abcdef0123456789",
    );
    const encoded = JSON.stringify(doc);
    expect(encoded.includes(ip)).toBe(false);
    expect(doc.path).toBe("/listings");
    expect(doc.props?.referrer).toBe("https://google.com/search");
    expect(doc.name).toBe("pageview");
  });

  test("drops unsafe meta keys", () => {
    const doc = toStoredEvent(
      {
        type: "event",
        name: "search",
        meta: { $where: "1", "a.b": "no", constructor: "bad", city: "astana" },
      },
      "abcdef0123456789",
    );
    expect(doc.name).toBe("search");
    expect(doc.props).toEqual({ city: "astana" });
  });

  test("stores bot funnel events under a hashed visitor id", () => {
    const now = new Date("2026-12-09T12:00:00.000Z");
    const doc = toBotStoredEvent(
      { type: "post_abandoned", telegramId: 9001, at: now, step: "Photos" },
      now,
    );
    expect(doc.name).toBe("bot_post_abandoned");
    expect(doc.props).toEqual({ step: "photos" });
    expect(JSON.stringify(doc).includes("9001")).toBe(false);
  });
});

describe("range errors stay explicit", () => {
  test("invalid analytics range is a 400", async () => {
    const { resolveAnalyticsRange } = await import("../admin-analytics/analytics.range");
    expect(() => resolveAnalyticsRange("2d")).toThrow(ApiError);
  });
});
