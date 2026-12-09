import { Elysia, t } from "elysia";
import { BotListingModel } from "../models/BotListing";
import { PostModel } from "../models/Post";

function roomsFromDetails(details: Record<string, unknown> | undefined): number {
  if (!details) {
    return 0;
  }
  if (typeof details.rooms === "number") {
    return details.rooms;
  }
  if (typeof details.rooms_count === "number") {
    return details.rooms_count;
  }
  return 0;
}

function areaFromDetails(details: Record<string, unknown> | undefined): number | undefined {
  if (!details) {
    return undefined;
  }
  for (const key of ["area_total", "house_area", "room_area", "land_area"] as const) {
    const value = details[key];
    if (typeof value === "number") {
      return value;
    }
  }
  return undefined;
}

export const postsRoutes = new Elysia({ prefix: "/api/posts" })
  .get("/", async () => {
    const now = new Date();
    const [posts, botListings] = await Promise.all([
      PostModel.find({ status: "ACTIVE" }).sort({ createdAt: -1 }).lean(),
      BotListingModel.find({
        status: "ACTIVE",
        deletedAt: null,
        $or: [{ expiresAt: { $exists: false } }, { expiresAt: { $gt: now } }],
      })
        .sort({ publishedAt: -1, createdAt: -1 })
        .limit(100)
        .lean(),
    ]);

    const fromPosts = posts.map((post) => ({
      id: String(post._id),
      title: post.title,
      description: post.description,
      price: post.price,
      district: post.district,
      rooms: post.rooms,
      contactPhone: post.contactPhone,
      status: post.status,
      source: post.source,
      authorId: String(post.authorId),
      createdAt:
        post.createdAt instanceof Date
          ? post.createdAt.toISOString()
          : String(post.createdAt),
    }));

    const fromBot = botListings.map((listing) => {
      const details = (listing.details ?? {}) as Record<string, unknown>;
      const rooms = roomsFromDetails(details);
      const area = areaFromDetails(details);
      const floor = typeof details.floor === "number" ? details.floor : undefined;
      const title =
        listing.dealType === "sale"
          ? `Продажа · ${listing.propertyType}`
          : `Аренда · ${listing.propertyType}`;
      return {
        id: String(listing._id),
        title,
        description: listing.description ?? "",
        price: listing.price,
        district: listing.district,
        rooms,
        area,
        floor,
        contactPhone: listing.contactPhone,
        status: "ACTIVE" as const,
        source: "telegram" as const,
        authorId: String(listing.authorId),
        code: listing.code,
        createdAt:
          listing.createdAt instanceof Date
            ? listing.createdAt.toISOString()
            : String(listing.createdAt),
      };
    });

    return [...fromBot, ...fromPosts].sort((a, b) =>
      a.createdAt < b.createdAt ? 1 : -1
    );
  })
  .post(
    "/",
    async ({ body, set }) => {
      const post = await PostModel.create({
        title: body.title,
        description: body.description,
        price: body.price,
        district: body.district,
        rooms: body.rooms,
        contactPhone: body.contactPhone,
        source: body.source ?? "web",
        authorId: body.authorId,
        status: "PENDING_PAYMENT",
      });

      set.status = 201;
      return {
        id: String(post._id),
        title: post.title,
        description: post.description,
        price: post.price,
        district: post.district,
        rooms: post.rooms,
        contactPhone: post.contactPhone,
        status: post.status,
        source: post.source,
        authorId: String(post.authorId),
        createdAt: post.createdAt?.toISOString?.() ?? new Date().toISOString(),
      };
    },
    {
      body: t.Object({
        title: t.String({ minLength: 1 }),
        description: t.String({ minLength: 1 }),
        price: t.Number({ minimum: 0 }),
        district: t.String({ minLength: 1 }),
        rooms: t.Number({ minimum: 0 }),
        contactPhone: t.String({ minLength: 1 }),
        source: t.Optional(t.Union([t.Literal("web"), t.Literal("telegram")])),
        authorId: t.String({ minLength: 1 }),
      }),
    }
  );
