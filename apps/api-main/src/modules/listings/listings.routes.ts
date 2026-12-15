import { Elysia, t } from "elysia";
import { ApiError, errorBody } from "../../lib/api-error";
import { readCookie, USER_ACCESS_COOKIE } from "../user-auth/user-auth.cookies";
import { getUserFromAccessToken } from "../user-auth/user-auth.service";
import {
  cityListingStats,
  clearDraft,
  countActiveListings,
  deleteListing,
  districtListingStats,
  getDraft,
  getMineListings,
  getPublicListing,
  listFavoriteListings,
  queryListings,
  saveDraft,
  withdrawListing,
} from "./listings.service";
import { createWebListing } from "./listings.create";

type HeaderSetter = { headers: { [key: string]: string | number | string[] | undefined } };

const strict = { additionalProperties: false } as const;

function handleError(error: unknown, set: HeaderSetter) {
  if (error instanceof ApiError) {
    return new Response(JSON.stringify(errorBody(error.code, error.message)), {
      status: error.status,
    });
  }
  console.error("[listings]", error);
  return new Response(JSON.stringify(errorBody("INTERNAL", "Something went wrong")), {
    status: 500,
  });
}

async function requireUser(request: Request) {
  const token = readCookie(request.headers.get("cookie"), USER_ACCESS_COOKIE);
  if (!token) throw new ApiError(401, "UNAUTHORIZED", "Sign in required");
  const user = await getUserFromAccessToken(token);
  if (!user) throw new ApiError(401, "UNAUTHORIZED", "Sign in required");
  return user;
}

function parseRooms(raw: string | undefined): number[] | undefined {
  if (!raw) return undefined;
  const rooms = raw
    .split(",")
    .map((v) => Number(v))
    .filter((n) => [0, 1, 2, 3, 4, 5, 6].includes(n));
  return rooms.length ? rooms : undefined;
}

export const publicListingsRoutes = new Elysia({ name: "public-listings" })
  .get("/api/v1/listings", async ({ query, set }) => {
    try {
      const result = await queryListings({
        dealType: query.dealType === "sale" || query.dealType === "rent" ? query.dealType : undefined,
        city: query.city,
        district: query.district,
        rooms: parseRooms(query.rooms),
        priceMin: query.priceMin ? Number(query.priceMin) : undefined,
        priceMax: query.priceMax ? Number(query.priceMax) : undefined,
        furnished: query.furnished === "1",
        pets: query.pets === "1",
        nearMetro: query.nearMetro === "1",
        isNew: query.isNew === "1",
        cursor: query.cursor,
        limit: query.limit ? Number(query.limit) : 12,
        sort:
          query.sort === "price_asc" || query.sort === "price_desc" || query.sort === "newest"
            ? query.sort
            : "newest",
      });
      set.headers["cache-control"] = "public, max-age=30";
      return result;
    } catch (error) {
      return handleError(error, set);
    }
  })
  .get("/api/v1/listings/count", async ({ query, set }) => {
    try {
      const dealType = query.dealType === "sale" || query.dealType === "rent" ? query.dealType : undefined;
      const total = await countActiveListings(dealType);
      set.headers["cache-control"] = "public, max-age=30";
      return { data: { total } };
    } catch (error) {
      return handleError(error, set);
    }
  })
  .get("/api/v1/listings/city-stats", async ({ query, set }) => {
    try {
      const dealType = query.dealType === "sale" || query.dealType === "rent" ? query.dealType : undefined;
      const data = await cityListingStats(dealType);
      set.headers["cache-control"] = "public, max-age=30";
      return { data };
    } catch (error) {
      return handleError(error, set);
    }
  })
  .get("/api/v1/listings/district-stats", async ({ query, set }) => {
    try {
      const dealType = query.dealType === "sale" || query.dealType === "rent" ? query.dealType : undefined;
      const cities = Array.isArray(query.city) ? query.city : query.city ? [query.city] : [];
      const data = await districtListingStats({
        dealType,
        cities: cities.filter((city): city is string => typeof city === "string"),
      });
      set.headers["cache-control"] = "public, max-age=30";
      return { data };
    } catch (error) {
      return handleError(error, set);
    }
  })
  .get("/api/v1/listings/mine", async ({ request, set }) => {
    try {
      const user = await requireUser(request);
      const data = await getMineListings(String(user._id));
      return { data };
    } catch (error) {
      return handleError(error, set);
    }
  })
  .get("/api/v1/listings/favorites", async ({ request, set }) => {
    try {
      const user = await requireUser(request);
      const data = await listFavoriteListings(String(user._id));
      return { data };
    } catch (error) {
      return handleError(error, set);
    }
  })
  .get("/api/v1/listings/:id", async ({ params, set }) => {
    try {
      const data = await getPublicListing(params.id);
      return { data };
    } catch (error) {
      return handleError(error, set);
    }
  })
  .post("/api/v1/listings", async ({ request, set, body }) => {
    try {
      const user = await requireUser(request);
      const created = await createWebListing(user, body);
      return { data: created };
    } catch (error) {
      return handleError(error, set);
    }
  }, {
    body: t.Object(
      {
        dealType: t.Union([t.Literal("rent"), t.Literal("sale")]),
        propertyType: t.String({ minLength: 2, maxLength: 32 }),
        ownerType: t.String({ minLength: 2, maxLength: 32 }),
        city: t.String({ minLength: 2, maxLength: 32 }),
        district: t.String({ minLength: 1, maxLength: 64 }),
        address: t.String({ minLength: 5, maxLength: 200 }),
        complex: t.Optional(t.String({ maxLength: 120 })),
        price: t.Number({ minimum: 1 }),
        deposit: t.Optional(t.Number({ minimum: 0 })),
        description: t.Optional(t.String({ maxLength: 600 })),
        contactPhone: t.String({ minLength: 8, maxLength: 20 }),
        whatsapp: t.Optional(t.Boolean()),
        details: t.Optional(t.Record(t.String(), t.Any())),
        mediaIds: t.Optional(t.Array(t.String({ minLength: 24, maxLength: 24 }), { maxItems: 10 })),
        photos: t.Array(
          t.Object({
            mediaId: t.Optional(t.String({ minLength: 24, maxLength: 24 })),
            url: t.Optional(t.String()),
            tgFileId: t.Optional(t.String()),
            tgFileUniqueId: t.Optional(t.String()),
            width: t.Optional(t.Number()),
            height: t.Optional(t.Number()),
          }),
          { minItems: 0, maxItems: 10 },
        ),
      },
      strict,
    ),
  })
  .post("/api/v1/listings/:id/withdraw", async ({ request, set, params }) => {
    try {
      const user = await requireUser(request);
      return { data: await withdrawListing(String(user._id), params.id) };
    } catch (error) {
      return handleError(error, set);
    }
  })
  .delete("/api/v1/listings/:id", async ({ request, set, params }) => {
    try {
      const user = await requireUser(request);
      return { data: await deleteListing(String(user._id), params.id) };
    } catch (error) {
      return handleError(error, set);
    }
  })
  .get("/api/v1/drafts/listing", async ({ request, set }) => {
    try {
      const user = await requireUser(request);
      return { data: await getDraft(String(user._id)) };
    } catch (error) {
      return handleError(error, set);
    }
  })
  .put("/api/v1/drafts/listing", async ({ request, set, body }) => {
    try {
      const user = await requireUser(request);
      return { data: await saveDraft(String(user._id), body.data, body.step) };
    } catch (error) {
      return handleError(error, set);
    }
  }, {
    body: t.Object(
      {
        data: t.Record(t.String(), t.Any()),
        step: t.Optional(t.String({ maxLength: 64 })),
      },
      strict,
    ),
  })
  .delete("/api/v1/drafts/listing", async ({ request, set }) => {
    try {
      const user = await requireUser(request);
      return { data: await clearDraft(String(user._id)) };
    } catch (error) {
      return handleError(error, set);
    }
  });
