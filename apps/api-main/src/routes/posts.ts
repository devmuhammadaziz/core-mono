import { Elysia, t } from "elysia";
import { PostModel } from "../models/Post";

export const postsRoutes = new Elysia({ prefix: "/api/posts" })
  .get("/", async () => {
    const posts = await PostModel.find({ status: "ACTIVE" })
      .sort({ createdAt: -1 })
      .lean();

    return posts.map((post) => ({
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
