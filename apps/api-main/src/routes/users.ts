import { Elysia, t } from "elysia";
import { UserModel } from "../models/User";

export const usersRoutes = new Elysia({ prefix: "/api/users" })
  .get("/", async () => {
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
  .get(
    "/:id",
    async ({ params, set }) => {
      const user = await UserModel.findById(params.id).lean();
      if (!user) {
        set.status = 404;
        return { error: "User not found" };
      }

      return {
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
      };
    },
    {
      params: t.Object({ id: t.String() }),
    }
  );
