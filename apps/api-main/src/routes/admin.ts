import { Elysia, t } from "elysia";
import { requireAdminPlugin } from "../plugins/require-admin";
import { PostModel } from "../models/Post";
import { UserModel } from "../models/User";

export const adminRoutes = new Elysia({ prefix: "/api/admin", normalize: false })
  .use(requireAdminPlugin())
  .get("/users", async () => {
    const users = await UserModel.find().sort({ createdAt: -1 }).lean();
    return users.map((user) => ({
      id: String(user._id),
      email: user.email,
      phone: user.phone,
      name: user.name,
      role: user.role,
      telegramId: user.telegramId,
      createdAt:
        user.createdAt instanceof Date
          ? user.createdAt.toISOString()
          : String(user.createdAt),
    }));
  })
  .get("/posts/pending", async () => {
    const posts = await PostModel.find({
      status: { $in: ["PENDING_PAYMENT", "REJECTED"] },
    })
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
  .patch(
    "/posts/:id/status",
    async ({ params, body, set }) => {
      const post = await PostModel.findByIdAndUpdate(
        params.id,
        { status: body.status },
        { new: true }
      ).lean();

      if (!post) {
        set.status = 404;
        return { error: "Post not found" };
      }

      return {
        id: String(post._id),
        status: post.status,
      };
    },
    {
      params: t.Object({ id: t.String() }),
      body: t.Object({
        status: t.Union([
          t.Literal("PENDING_PAYMENT"),
          t.Literal("ACTIVE"),
          t.Literal("REJECTED"),
        ]),
      }),
    }
  );
