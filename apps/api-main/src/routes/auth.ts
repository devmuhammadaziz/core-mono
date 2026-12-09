import { Elysia, t } from "elysia";
import { UserModel } from "../models/User";

/**
 * Starter auth surface — wire JWT / sessions later.
 * POST /api/auth/register creates a user with a plain passwordHash placeholder
 * (hash with bcrypt/argon2 before production).
 */
export const authRoutes = new Elysia({ prefix: "/api/auth" }).post(
  "/register",
  async ({ body, set }) => {
    const existing = await UserModel.findOne({
      $or: [
        ...(body.email ? [{ email: body.email }] : []),
        ...(body.phone ? [{ phone: body.phone }] : []),
      ],
    }).lean();

    if (existing) {
      set.status = 409;
      return { error: "User already exists with this email or phone" };
    }

    if (!body.email && !body.phone) {
      set.status = 400;
      return { error: "email or phone is required" };
    }

    const user = await UserModel.create({
      email: body.email,
      phone: body.phone,
      name: body.name,
      passwordHash: body.password,
      role: body.role ?? "user",
      telegramId: body.telegramId,
      source: "web",
    });

    set.status = 201;
    return {
      id: String(user._id),
      email: user.email,
      phone: user.phone,
      name: user.name,
      role: user.role,
      telegramId: user.telegramId,
      createdAt: user.createdAt?.toISOString?.() ?? new Date().toISOString(),
    };
  },
  {
    body: t.Object({
      email: t.Optional(t.String({ format: "email" })),
      phone: t.Optional(t.String()),
      name: t.String({ minLength: 1 }),
      password: t.String({ minLength: 6 }),
      role: t.Optional(t.Union([t.Literal("user"), t.Literal("admin")])),
      telegramId: t.Optional(t.Number()),
    }),
  }
);
