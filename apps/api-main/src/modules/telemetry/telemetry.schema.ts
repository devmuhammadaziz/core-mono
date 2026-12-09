import { t } from "elysia";

const strict = { additionalProperties: false } as const;

const pathString = t.String({ minLength: 1, maxLength: 200 });
const localeString = t.String({ minLength: 2, maxLength: 8, pattern: "^[a-z]{2}(?:-[A-Za-z]{2})?$" });
const device = t.Union([t.Literal("mobile"), t.Literal("tablet"), t.Literal("desktop")]);

const metaValue = t.Union([
  t.String({ maxLength: 80 }),
  t.Number({ minimum: -1_000_000_000, maximum: 1_000_000_000 }),
  t.Boolean(),
]);

const pageviewEvent = t.Object(
  {
    type: t.Literal("pageview"),
    path: pathString,
    referrer: t.Optional(t.String({ minLength: 1, maxLength: 200 })),
    locale: localeString,
    device,
  },
  strict,
);

const vitalsEvent = t.Object(
  {
    type: t.Literal("vitals"),
    name: t.Union([t.Literal("LCP"), t.Literal("INP"), t.Literal("CLS"), t.Literal("TTFB")]),
    value: t.Number({ minimum: 0, maximum: 600_000 }),
    rating: t.Union([t.Literal("good"), t.Literal("needs-improvement"), t.Literal("poor")]),
    path: pathString,
  },
  strict,
);

const customEvent = t.Object(
  {
    type: t.Literal("event"),
    name: t.Union([
      t.Literal("search"),
      t.Literal("listing_view"),
      t.Literal("phone_reveal"),
      t.Literal("telegram_click"),
      t.Literal("message_sent"),
      t.Literal("favorite_add"),
      t.Literal("share"),
      t.Literal("post_start"),
    ]),
    path: t.Optional(pathString),
    listingId: t.Optional(t.String({ minLength: 1, maxLength: 64, pattern: "^[A-Za-z0-9_-]+$" })),
    meta: t.Optional(
      t.Object(
        {},
        {
          additionalProperties: metaValue,
          maxProperties: 8,
        },
      ),
    ),
  },
  strict,
);

export const collectBody = t.Object(
  {
    events: t.Array(t.Union([pageviewEvent, vitalsEvent, customEvent]), { minItems: 1, maxItems: 20 }),
  },
  strict,
);

const isoDate = t.String({
  minLength: 20,
  maxLength: 40,
  pattern: "^\\d{4}-\\d{2}-\\d{2}T\\d{2}:\\d{2}:\\d{2}(?:\\.\\d{1,6})?(?:Z|[+-]\\d{2}:\\d{2})$",
});

const botEvent = t.Object(
  {
    type: t.Union([
      t.Literal("start"),
      t.Literal("registered"),
      t.Literal("post_started"),
      t.Literal("post_step"),
      t.Literal("post_abandoned"),
      t.Literal("post_submitted"),
      t.Literal("confirmed"),
    ]),
    telegramId: t.Integer({ minimum: 1, maximum: Number.MAX_SAFE_INTEGER }),
    at: isoDate,
    step: t.Optional(t.String({ minLength: 1, maxLength: 40, pattern: "^[a-z0-9_]{1,40}$" })),
  },
  strict,
);

export const botEventsBody = t.Object(
  {
    events: t.Array(botEvent, { minItems: 1, maxItems: 20 }),
  },
  strict,
);
