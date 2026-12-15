import { t } from "elysia";

export const botPhotoSchema = t.Object({
  mediaId: t.Optional(t.String({ minLength: 8, maxLength: 64 })),
  tgFileId: t.Optional(t.String({ maxLength: 512 })),
  tgFileUniqueId: t.Optional(t.String({ maxLength: 256 })),
  width: t.Optional(t.Number()),
  height: t.Optional(t.Number()),
  url: t.Optional(t.String({ maxLength: 1000 })),
  thumbUrl: t.Optional(t.String({ maxLength: 1000 })),
  cardUrl: t.Optional(t.String({ maxLength: 1000 })),
  blurDataUrl: t.Optional(t.String({ maxLength: 8000 })),
});

export const listingDraftSchema = t.Object({
  dealType: t.Union([t.Literal("rent"), t.Literal("sale")]),
  propertyType: t.Union([
    t.Literal("apartment"),
    t.Literal("house"),
    t.Literal("room"),
    t.Literal("commercial"),
    t.Literal("land"),
  ]),
  ownerType: t.Union([
    t.Literal("owner"),
    t.Literal("agent"),
    t.Literal("developer"),
  ]),
  city: t.Union([
    t.Literal("astana"),
    t.Literal("almaty"),
    t.Literal("shymkent"),
    t.Literal("karaganda"),
    t.Literal("aktobe"),
    t.Literal("taraz"),
    t.Literal("pavlodar"),
    t.Literal("oskemen"),
    t.Literal("semey"),
    t.Literal("atyrau"),
    t.Literal("kostanay"),
    t.Literal("kyzylorda"),
    t.Literal("petropavl"),
    t.Literal("aktau"),
    t.Literal("turkistan"),
    t.Literal("oral"),
  ]),
  district: t.String({ minLength: 1, maxLength: 64 }),
  address: t.String({ minLength: 1, maxLength: 500 }),
  complex: t.Optional(t.String({ maxLength: 200 })),
  photos: t.Array(botPhotoSchema, { minItems: 1, maxItems: 10 }),
  details: t.Record(t.String(), t.Unknown()),
  price: t.Number({ minimum: 0 }),
  deposit: t.Optional(t.Number({ minimum: 0 })),
  description: t.Optional(t.String({ maxLength: 8000 })),
  contactPhone: t.String({ minLength: 10, maxLength: 20 }),
  whatsapp: t.Boolean(),
  showUsername: t.Optional(t.Boolean()),
  telegramUsername: t.Optional(t.String({ maxLength: 64 })),
});

export const upsertUserBodySchema = t.Object({
  telegramId: t.Number(),
  username: t.Optional(t.Union([t.String({ maxLength: 64 }), t.Null()])),
  firstName: t.Optional(t.Union([t.String({ maxLength: 128 }), t.Null()])),
  lastName: t.Optional(t.Union([t.String({ maxLength: 128 }), t.Null()])),
});

export const registerUserBodySchema = t.Object({
  phone: t.String({ minLength: 10, maxLength: 20 }),
  language: t.Union([t.Literal("ru"), t.Literal("kk")]),
});

export const patchUserBodySchema = t.Object({
  language: t.Optional(t.Union([t.Literal("ru"), t.Literal("kk")])),
  phone: t.Optional(t.String({ minLength: 10, maxLength: 20 })),
  lastSeenAt: t.Optional(t.String({ format: "date-time" })),
});

export const telegramIdParamSchema = t.Object({
  telegramId: t.String({ pattern: "^[0-9]+$", minLength: 1, maxLength: 20 }),
});

export const listingIdParamSchema = t.Object({
  id: t.String({ minLength: 1 }),
});

export const createListingBodySchema = t.Object({
  telegramId: t.Number(),
  draft: listingDraftSchema,
});

export const claimPublishBodySchema = t.Object({
  adminTelegramId: t.String({ minLength: 1 }),
});

export const publishedBodySchema = t.Object({
  channelMessageIds: t.Array(t.Number(), { minItems: 1 }),
  adminTelegramId: t.String({ minLength: 1 }),
});

export const rejectBodySchema = t.Object({
  reason: t.String({ minLength: 1, maxLength: 2000 }),
  adminTelegramId: t.String({ minLength: 1 }),
});

export const withdrawBodySchema = t.Object({
  telegramId: t.Number(),
});

export const photoFileIdsBodySchema = t.Object({
  fileIds: t.Array(t.String({ minLength: 20, maxLength: 256 }), {
    minItems: 1,
    maxItems: 10,
  }),
});

export const userListingsQuerySchema = t.Object({
  limit: t.Optional(t.Numeric({ minimum: 1, maximum: 24 })),
});