import { describe, expect, test } from "bun:test";
import { Elysia } from "elysia";
import { botEventsBody, collectBody } from "./telemetry.schema";

function collectApp() {
  return new Elysia({ normalize: false }).post("/collect", ({ body }) => ({ events: body.events.length }), {
    body: collectBody,
  });
}

const pageview = {
  type: "pageview",
  path: "/listings",
  locale: "ru",
  device: "desktop",
};

describe("telemetry schema", () => {
  test("accepts a mixed batch and rejects unknown fields", async () => {
    const app = collectApp();
    const ok = await app.handle(
      new Request("http://localhost/collect", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          events: [
            pageview,
            { type: "vitals", name: "LCP", value: 1800, rating: "good", path: "/" },
            { type: "event", name: "listing_view", listingId: "jl-12", meta: { rooms: 2 } },
          ],
        }),
      }),
    );
    expect(ok.status).toBe(200);

    const extra = await app.handle(
      new Request("http://localhost/collect", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ events: [{ ...pageview, extra: true }] }),
      }),
    );
    expect(extra.status).toBe(422);
  });

  test("rejects more than 20 events", async () => {
    const app = collectApp();
    const events = Array.from({ length: 21 }, () => pageview);
    const response = await app.handle(
      new Request("http://localhost/collect", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ events }),
      }),
    );
    expect(response.status).toBe(422);
  });

  test("accepts a bot funnel batch", async () => {
    const app = new Elysia({ normalize: false }).post("/events", () => ({ ok: true }), { body: botEventsBody });
    const response = await app.handle(
      new Request("http://localhost/events", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          events: [{ type: "post_step", telegramId: 42, at: "2026-12-09T12:00:00.000Z", step: "photos" }],
        }),
      }),
    );
    expect(response.status).toBe(200);
  });
});
