import { createHash, randomBytes, createHmac, timingSafeEqual } from "node:crypto";
import mongoose from "mongoose";
import { env } from "../../config/env";
import { ApiError } from "../../lib/api-error";
import { signUserAccessToken } from "../../lib/jwt-user";
import { normalizePhone } from "../../lib/phone";
import { FavoriteModel } from "../../models/Favorite";
import { LoginTokenModel } from "../../models/LoginToken";
import { SupportMessageModel } from "../../models/SupportMessage";
import { UserModel, type UserDocument, type UserLanguage, type UserType } from "../../models/User";
import { UserSessionModel } from "../../models/UserSession";
import { toPublicUserDTO, type PublicUserDTO } from "./user-auth.dto";

const REFRESH_TTL_MS = 30 * 24 * 60 * 60 * 1000;
const LOGIN_TOKEN_TTL_MS = 5 * 60 * 1000;

export type RequestMeta = { ip?: string; userAgent?: string };

function hashToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

function clip(value: string | undefined, max: number): string | undefined {
  if (!value) return undefined;
  const trimmed = value.replace(/[\r\n\0]/g, " ").trim();
  return trimmed ? trimmed.slice(0, max) : undefined;
}

function safeNextPath(raw: string | undefined): string {
  if (!raw) return "/dashboard";
  const value = raw.trim();
  if (!value.startsWith("/") || value.startsWith("//") || value.includes("://")) {
    return "/dashboard";
  }
  if (value.length > 300) return "/dashboard";
  return value;
}

function webRedirect(path: string): string {
  const base = env.USER_WEB_URL.replace(/\/$/, "");
  // Default locale prefix
  const normalized = path.startsWith("/ru") || path.startsWith("/kk") || path.startsWith("/en")
    ? path
    : `/ru${path.startsWith("/") ? path : `/${path}`}`;
  return `${base}${normalized}`;
}

export function redirectAfterAuth(user: UserDocument, next?: string): string {
  if (!user.onboardingCompleted) {
    return webRedirect("/onboarding");
  }
  return webRedirect(safeNextPath(next));
}

async function createUserSession(
  userId: mongoose.Types.ObjectId,
  meta: RequestMeta,
  familyId?: string,
): Promise<{ id: string; refreshToken: string; accessToken: string; user: UserDocument }> {
  const user = await UserModel.findById(userId);
  if (!user || user.isBlocked) {
    throw new ApiError(403, "USER_BLOCKED", "Account is blocked");
  }
  const refreshToken = randomBytes(32).toString("base64url");
  const now = new Date();
  const session = await UserSessionModel.create({
    userId,
    refreshTokenHash: hashToken(refreshToken),
    familyId: familyId ?? randomBytes(16).toString("hex"),
    ip: clip(meta.ip, 64),
    userAgent: clip(meta.userAgent, 256),
    createdAt: now,
    lastUsedAt: now,
    expiresAt: new Date(now.getTime() + REFRESH_TTL_MS),
  });
  const accessToken = signUserAccessToken(
    {
      sub: String(user._id),
      sid: String(session._id),
      role: user.role === "admin" ? "admin" : "user",
    },
    Math.floor(Date.now() / 1000),
    env.USER_JWT_SECRET,
  );
  return { id: String(session._id), refreshToken, accessToken, user };
}

export async function issueSessionForUser(
  userId: mongoose.Types.ObjectId,
  meta: RequestMeta,
): Promise<{ accessToken: string; refreshToken: string; user: PublicUserDTO }> {
  const session = await createUserSession(userId, meta);
  return {
    accessToken: session.accessToken,
    refreshToken: session.refreshToken,
    user: toPublicUserDTO(session.user),
  };
}

export async function getUserFromAccessToken(token: string): Promise<UserDocument | null> {
  const { verifyUserAccessToken, UserTokenError } = await import("../../lib/jwt-user");
  try {
    const claims = verifyUserAccessToken(token, Math.floor(Date.now() / 1000), env.USER_JWT_SECRET);
    const session = await UserSessionModel.findById(claims.sid).lean();
    if (!session || session.revokedAt || session.expiresAt.getTime() <= Date.now()) {
      return null;
    }
    if (String(session.userId) !== claims.sub) return null;
    const user = await UserModel.findById(claims.sub);
    if (!user || user.isBlocked) return null;
    return user;
  } catch (error) {
    if (error instanceof UserTokenError) return null;
    throw error;
  }
}

export async function refreshUserSession(
  refreshToken: string,
  meta: RequestMeta,
): Promise<{ accessToken: string; refreshToken: string; user: PublicUserDTO }> {
  const hash = hashToken(refreshToken);
  const existing = await UserSessionModel.findOne({ refreshTokenHash: hash });
  if (!existing || existing.revokedAt || existing.expiresAt.getTime() <= Date.now()) {
    throw new ApiError(401, "INVALID_REFRESH", "Session expired");
  }
  if (existing.replacedById) {
    await UserSessionModel.updateMany(
      { familyId: existing.familyId, revokedAt: null },
      { $set: { revokedAt: new Date(), revokeReason: "reuse" } },
    );
    throw new ApiError(401, "INVALID_REFRESH", "Session expired");
  }
  existing.revokedAt = new Date();
  existing.revokeReason = "rotated";
  await existing.save();
  const next = await createUserSession(existing.userId, meta, existing.familyId);
  existing.replacedById = next.id as unknown as mongoose.Types.ObjectId;
  await existing.save();
  return {
    accessToken: next.accessToken,
    refreshToken: next.refreshToken,
    user: toPublicUserDTO(next.user),
  };
}

export async function logoutUserSession(refreshToken?: string, accessUserId?: string): Promise<void> {
  if (refreshToken) {
    const hash = hashToken(refreshToken);
    await UserSessionModel.updateOne(
      { refreshTokenHash: hash, revokedAt: null },
      { $set: { revokedAt: new Date(), revokeReason: "logout" } },
    );
  }
  if (accessUserId && mongoose.isValidObjectId(accessUserId)) {
    // optional: no-op; refresh revoke is enough
  }
}

export async function upsertGoogleUser(input: {
  googleId: string;
  email: string;
  name: string;
  avatarUrl?: string;
}): Promise<{ user: UserDocument; isNew: boolean }> {
  const existing = await UserModel.findOne({ googleId: input.googleId });
  if (existing) {
    existing.name = input.name || existing.name;
    if (input.avatarUrl) existing.avatarUrl = input.avatarUrl;
    if (input.email) existing.email = input.email.toLowerCase();
    existing.lastSeenAt = new Date();
    existing.updatedAt = new Date();
    await existing.save();
    return { user: existing, isNew: false };
  }

  const byEmail = input.email
    ? await UserModel.findOne({ email: input.email.toLowerCase() })
    : null;
  if (byEmail) {
    if (byEmail.googleId && byEmail.googleId !== input.googleId) {
      throw new ApiError(409, "ACCOUNT_CONFLICT", "Email belongs to another account");
    }
    byEmail.googleId = input.googleId;
    byEmail.name = input.name || byEmail.name;
    if (input.avatarUrl) byEmail.avatarUrl = input.avatarUrl;
    byEmail.lastSeenAt = new Date();
    byEmail.updatedAt = new Date();
    if (!byEmail.source || byEmail.source === "web") byEmail.source = "google";
    await byEmail.save();
    return { user: byEmail, isNew: false };
  }

  const user = await UserModel.create({
    googleId: input.googleId,
    email: input.email.toLowerCase(),
    name: input.name || "User",
    avatarUrl: input.avatarUrl,
    role: "user",
    source: "google",
    language: "ru",
    onboardingCompleted: false,
    phoneVerified: false,
    createdAt: new Date(),
    updatedAt: new Date(),
    lastSeenAt: new Date(),
  });
  return { user, isNew: true };
}

export async function startTelegramLogin(linkingUserId?: string): Promise<{
  token: string;
  deepLink: string;
  expiresAt: string;
}> {
  const token = randomBytes(32).toString("base64url");
  const now = new Date();
  await LoginTokenModel.create({
    tokenHash: hashToken(token),
    status: "pending",
    ...(linkingUserId && mongoose.isValidObjectId(linkingUserId)
      ? { linkingUserId: new mongoose.Types.ObjectId(linkingUserId) }
      : {}),
    createdAt: now,
    expiresAt: new Date(now.getTime() + LOGIN_TOKEN_TTL_MS),
  });
  return {
    token,
    deepLink: `https://t.me/${env.BOT_USERNAME}?start=auth_${token}`,
    expiresAt: new Date(now.getTime() + LOGIN_TOKEN_TTL_MS).toISOString(),
  };
}

export async function completeTelegramLogin(input: {
  token: string;
  telegramId: number;
  phone: string;
  username?: string;
  firstName?: string;
  lastName?: string;
}): Promise<{ status: "ready" | "conflict"; conflictReason?: string }> {
  const hash = hashToken(input.token);
  const doc = await LoginTokenModel.findOne({ tokenHash: hash });
  if (!doc || doc.expiresAt.getTime() <= Date.now()) {
    throw new ApiError(410, "TOKEN_EXPIRED", "Login link expired");
  }
  if (doc.status !== "pending") {
    throw new ApiError(409, "TOKEN_USED", "Login link already used");
  }

  const phone = normalizePhone(input.phone);
  if (!phone) {
    throw new ApiError(422, "INVALID_PHONE", "Invalid phone number");
  }

  const name =
    [input.firstName, input.lastName].filter(Boolean).join(" ").trim() ||
    input.username ||
    "Telegram user";

  const byTelegram = await UserModel.findOne({ telegramId: input.telegramId });
  const byPhone = await UserModel.findOne({ phone });

  const linkingId = doc.linkingUserId ? String(doc.linkingUserId) : null;

  if (linkingId) {
    const linker = await UserModel.findById(linkingId);
    if (!linker) {
      throw new ApiError(404, "USER_NOT_FOUND", "Account not found");
    }
    if (byTelegram && String(byTelegram._id) !== linkingId) {
      doc.status = "conflict";
      doc.conflictCode = "TELEGRAM_TAKEN";
      doc.conflictReason = "This Telegram account is already connected to another account.";
      doc.telegramId = input.telegramId;
      doc.phone = phone;
      await doc.save();
      return { status: "conflict", conflictReason: doc.conflictReason };
    }
    if (byPhone && String(byPhone._id) !== linkingId) {
      doc.status = "conflict";
      doc.conflictCode = "PHONE_TAKEN";
      doc.conflictReason = "This phone number is already connected to another account.";
      doc.telegramId = input.telegramId;
      doc.phone = phone;
      await doc.save();
      return { status: "conflict", conflictReason: doc.conflictReason };
    }
    linker.telegramId = input.telegramId;
    linker.phone = phone;
    linker.phoneVerified = true;
    if (input.username) linker.username = input.username;
    if (input.firstName) linker.firstName = input.firstName;
    if (input.lastName) linker.lastName = input.lastName;
    linker.updatedAt = new Date();
    await linker.save();
    doc.status = "ready";
    doc.userId = linker._id;
    doc.telegramId = input.telegramId;
    doc.phone = phone;
    doc.completedAt = new Date();
    await doc.save();
    return { status: "ready" };
  }

  // Fresh login
  if (byTelegram && byPhone && String(byTelegram._id) !== String(byPhone._id)) {
    doc.status = "conflict";
    doc.conflictCode = "IDENTITY_MISMATCH";
    doc.conflictReason = "This Telegram account is already connected to another account.";
    doc.telegramId = input.telegramId;
    doc.phone = phone;
    await doc.save();
    return { status: "conflict", conflictReason: doc.conflictReason };
  }

  let user = byTelegram ?? byPhone;
  if (user) {
    if (byPhone && byTelegram && String(byPhone._id) !== String(user._id)) {
      doc.status = "conflict";
      doc.conflictCode = "PHONE_TAKEN";
      doc.conflictReason = "This phone number is already connected to another account.";
      await doc.save();
      return { status: "conflict", conflictReason: doc.conflictReason };
    }
    user.telegramId = input.telegramId;
    user.phone = phone;
    user.phoneVerified = true;
    if (input.username) user.username = input.username;
    if (input.firstName) user.firstName = input.firstName;
    if (input.lastName) user.lastName = input.lastName;
    user.name = name || user.name;
    user.lastSeenAt = new Date();
    user.updatedAt = new Date();
    if (!user.registeredAt) user.registeredAt = new Date();
    await user.save();
  } else {
    user = await UserModel.create({
      telegramId: input.telegramId,
      phone,
      phoneVerified: true,
      name,
      username: input.username,
      firstName: input.firstName,
      lastName: input.lastName,
      role: "user",
      source: "telegram",
      language: "ru",
      onboardingCompleted: false,
      registeredAt: new Date(),
      createdAt: new Date(),
      updatedAt: new Date(),
      lastSeenAt: new Date(),
    });
  }

  doc.status = "ready";
  doc.userId = user._id;
  doc.telegramId = input.telegramId;
  doc.phone = phone;
  doc.completedAt = new Date();
  await doc.save();
  return { status: "ready" };
}

export async function pollTelegramLogin(
  token: string,
  meta: RequestMeta,
): Promise<
  | { status: "pending" | "expired" | "conflict"; conflictReason?: string; conflictCode?: string }
  | { status: "ready"; accessToken: string; refreshToken: string; user: PublicUserDTO; redirectTo: string }
> {
  const doc = await LoginTokenModel.findOne({ tokenHash: hashToken(token) });
  if (!doc) {
    return { status: "expired" };
  }
  if (doc.expiresAt.getTime() <= Date.now() && doc.status === "pending") {
    doc.status = "expired";
    await doc.save();
    return { status: "expired" };
  }
  if (doc.status === "pending") return { status: "pending" };
  if (doc.status === "conflict") {
    return {
      status: "conflict",
      conflictReason: doc.conflictReason ?? undefined,
      conflictCode: doc.conflictCode ?? undefined,
    };
  }
  if (doc.status === "used") {
    return { status: "expired" };
  }
  if (doc.status !== "ready" || !doc.userId) {
    return { status: "expired" };
  }

  const session = await issueSessionForUser(doc.userId, meta);
  doc.status = "used";
  await doc.save();
  const userDoc = await UserModel.findById(doc.userId);
  return {
    status: "ready",
    accessToken: session.accessToken,
    refreshToken: session.refreshToken,
    user: session.user,
    redirectTo: userDoc ? redirectAfterAuth(userDoc) : webRedirect("/dashboard"),
  };
}

export async function completeOnboarding(
  userId: string,
  input: {
    name: string;
    phone?: string;
    city: string;
    userType: UserType;
    language: UserLanguage;
    avatarUrl?: string;
  },
): Promise<PublicUserDTO> {
  const user = await UserModel.findById(userId);
  if (!user) throw new ApiError(404, "USER_NOT_FOUND", "User not found");

  const name = input.name.trim().slice(0, 120);
  if (name.length < 2) {
    throw new ApiError(422, "INVALID_NAME", "Name is required");
  }

  let phone = user.phone;
  if (input.phone) {
    const normalized = normalizePhone(input.phone);
    if (!normalized) throw new ApiError(422, "INVALID_PHONE", "Invalid phone number");
    const taken = await UserModel.findOne({ phone: normalized, _id: { $ne: user._id } });
    if (taken) throw new ApiError(409, "PHONE_TAKEN", "Phone already in use");
    phone = normalized;
    user.phoneVerified = true;
  }
  if (!phone) {
    throw new ApiError(422, "PHONE_REQUIRED", "Phone number is required");
  }

  user.name = name;
  user.phone = phone;
  user.city = input.city.trim().slice(0, 64);
  user.userType = input.userType;
  user.language = input.language;
  if (input.avatarUrl) user.avatarUrl = input.avatarUrl.slice(0, 500);
  user.onboardingCompleted = true;
  user.updatedAt = new Date();
  if (!user.registeredAt) user.registeredAt = new Date();
  await user.save();
  return toPublicUserDTO(user);
}

export async function updateUserProfile(
  userId: string,
  input: {
    name?: string;
    phone?: string;
    city?: string;
    language?: UserLanguage;
    avatarUrl?: string;
  },
): Promise<PublicUserDTO> {
  const user = await UserModel.findById(userId);
  if (!user) throw new ApiError(404, "USER_NOT_FOUND", "User not found");
  if (input.name) user.name = input.name.trim().slice(0, 120);
  if (input.city !== undefined) user.city = input.city.trim().slice(0, 64);
  if (input.language) user.language = input.language;
  if (input.avatarUrl !== undefined) user.avatarUrl = input.avatarUrl.slice(0, 500) || undefined;
  if (input.phone) {
    const normalized = normalizePhone(input.phone);
    if (!normalized) throw new ApiError(422, "INVALID_PHONE", "Invalid phone number");
    const taken = await UserModel.findOne({ phone: normalized, _id: { $ne: user._id } });
    if (taken) throw new ApiError(409, "PHONE_TAKEN", "Phone already in use");
    user.phone = normalized;
    user.phoneVerified = true;
  }
  user.updatedAt = new Date();
  await user.save();
  return toPublicUserDTO(user);
}

export async function createSupportMessage(input: {
  userId?: string;
  telegramId?: number;
  telegramUsername?: string;
  telegramChatId?: number;
  phone?: string;
  name?: string;
  reason: string;
  message: string;
  source?: "web" | "telegram";
  ip?: string;
}): Promise<{ id: string }> {
  const message = input.message.trim().slice(0, 1000);
  if (message.length < 5) {
    throw new ApiError(422, "INVALID_MESSAGE", "Message is too short");
  }
  const source = input.source === "telegram" ? "telegram" : "web";
  const username = input.telegramUsername?.replace(/^@/, "").trim().slice(0, 64);
  const doc = await SupportMessageModel.create({
    ...(input.userId && mongoose.isValidObjectId(input.userId)
      ? { userId: new mongoose.Types.ObjectId(input.userId) }
      : {}),
    telegramId: input.telegramId,
    ...(username ? { telegramUsername: username } : {}),
    telegramChatId: input.telegramChatId ?? input.telegramId,
    phone: input.phone?.slice(0, 20),
    name: input.name?.slice(0, 120),
    reason: input.reason.trim().slice(0, 120),
    message,
    source,
    status: "open",
    ip: clip(input.ip, 64),
    createdAt: new Date(),
  });

  try {
    const { enqueueJob } = await import("../jobs/jobs.service");
    await enqueueJob("support_notify", {
      supportId: String(doc._id),
      name: doc.name,
      phone: doc.phone,
      reason: doc.reason,
      message: doc.message,
      source: doc.source,
      telegramId: doc.telegramId,
      telegramUsername: doc.telegramUsername,
      telegramChatId: doc.telegramChatId,
    });
  } catch {
    // Non-fatal: support row is saved even if notify enqueue fails
  }

  return { id: String(doc._id) };
}

function mapSupportRow(row: {
  _id: mongoose.Types.ObjectId;
  userId?: mongoose.Types.ObjectId | null;
  telegramId?: number | null;
  telegramUsername?: string | null;
  telegramChatId?: number | null;
  phone?: string | null;
  name?: string | null;
  reason: string;
  message: string;
  source?: string | null;
  status: string;
  adminReply?: string | null;
  repliedAt?: Date | null;
  createdAt: Date;
  resolvedAt?: Date | null;
}) {
  return {
    id: String(row._id),
    userId: row.userId ? String(row.userId) : undefined,
    telegramId: row.telegramId ?? undefined,
    telegramUsername: row.telegramUsername ?? undefined,
    telegramChatId: row.telegramChatId ?? undefined,
    phone: row.phone ?? undefined,
    name: row.name ?? undefined,
    reason: row.reason,
    message: row.message,
    source: row.source === "telegram" ? ("telegram" as const) : ("web" as const),
    status: row.status === "resolved" ? ("resolved" as const) : ("open" as const),
    adminReply: row.adminReply ?? undefined,
    repliedAt: row.repliedAt?.toISOString(),
    createdAt: row.createdAt.toISOString(),
    resolvedAt: row.resolvedAt?.toISOString(),
  };
}

export async function listSupportMessages(status?: "open" | "resolved") {
  const filter = status ? { status } : {};
  const rows = await SupportMessageModel.find(filter).sort({ createdAt: -1 }).limit(100).lean();
  return rows.map((row) => mapSupportRow(row));
}

export async function resolveSupportMessage(id: string, adminId: string) {
  if (!mongoose.isValidObjectId(id)) {
    throw new ApiError(400, "INVALID_ID", "Invalid id");
  }
  const doc = await SupportMessageModel.findByIdAndUpdate(
    id,
    {
      $set: {
        status: "resolved",
        resolvedAt: new Date(),
        resolvedBy: new mongoose.Types.ObjectId(adminId),
      },
    },
    { new: true },
  );
  if (!doc) throw new ApiError(404, "NOT_FOUND", "Support message not found");
  return { id: String(doc._id), status: doc.status };
}

export async function replySupportMessage(id: string, adminId: string, reply: string) {
  if (!mongoose.isValidObjectId(id)) {
    throw new ApiError(400, "INVALID_ID", "Invalid id");
  }
  const text = reply.trim().slice(0, 2000);
  if (text.length < 1) {
    throw new ApiError(422, "INVALID_REPLY", "Reply is empty");
  }
  const doc = await SupportMessageModel.findById(id);
  if (!doc) throw new ApiError(404, "NOT_FOUND", "Support message not found");
  const chatId = doc.telegramChatId ?? doc.telegramId;
  if (typeof chatId !== "number" || !Number.isFinite(chatId)) {
    throw new ApiError(422, "NO_TELEGRAM", "This message has no Telegram chat to reply to");
  }

  doc.adminReply = text;
  doc.repliedAt = new Date();
  doc.repliedBy = new mongoose.Types.ObjectId(adminId);
  if (doc.status === "open") {
    doc.status = "resolved";
    doc.resolvedAt = doc.repliedAt;
    doc.resolvedBy = doc.repliedBy;
  }
  await doc.save();

  try {
    const { enqueueJob } = await import("../jobs/jobs.service");
    await enqueueJob("notify_user", {
      telegramId: chatId,
      message: text,
      supportId: String(doc._id),
    });
  } catch {
    throw new ApiError(503, "NOTIFY_FAILED", "Reply saved but Telegram delivery could not be queued");
  }

  return mapSupportRow(doc.toObject());
}

export async function listFavoriteIds(userId: string): Promise<string[]> {
  const rows = await FavoriteModel.find({ userId }).select("listingId").lean();
  return rows.map((r) => String(r.listingId));
}

export async function toggleFavorite(userId: string, listingId: string): Promise<{ favorited: boolean }> {
  if (!mongoose.isValidObjectId(listingId)) {
    throw new ApiError(400, "INVALID_ID", "Invalid listing id");
  }
  const existing = await FavoriteModel.findOne({ userId, listingId });
  if (existing) {
    await existing.deleteOne();
    return { favorited: false };
  }
  await FavoriteModel.create({
    userId: new mongoose.Types.ObjectId(userId),
    listingId: new mongoose.Types.ObjectId(listingId),
    createdAt: new Date(),
  });
  return { favorited: true };
}

/** PKCE helpers */
export function createPkcePair(): { verifier: string; challenge: string; state: string } {
  const verifier = randomBytes(32).toString("base64url");
  const challenge = createHash("sha256").update(verifier).digest("base64url");
  const state = randomBytes(24).toString("base64url");
  return { verifier, challenge, state };
}

export function encodeOauthStatePayload(payload: {
  state: string;
  verifier: string;
  next?: string;
}): string {
  const body = Buffer.from(JSON.stringify(payload)).toString("base64url");
  const sig = createHmac("sha256", env.USER_JWT_SECRET).update(body).digest("base64url");
  return `${body}.${sig}`;
}

export function decodeOauthStatePayload(raw: string): {
  state: string;
  verifier: string;
  next?: string;
} {
  const [body, sig] = raw.split(".");
  if (!body || !sig) throw new ApiError(400, "INVALID_OAUTH_STATE", "Invalid OAuth state");
  const expected = createHmac("sha256", env.USER_JWT_SECRET).update(body).digest("base64url");
  const a = Buffer.from(expected);
  const b = Buffer.from(sig);
  if (a.length !== b.length || !timingSafeEqual(a, b)) {
    throw new ApiError(400, "INVALID_OAUTH_STATE", "Invalid OAuth state");
  }
  try {
    const parsed = JSON.parse(Buffer.from(body, "base64url").toString("utf8")) as {
      state: string;
      verifier: string;
      next?: string;
    };
    if (!parsed.state || !parsed.verifier) {
      throw new ApiError(400, "INVALID_OAUTH_STATE", "Invalid OAuth state");
    }
    return parsed;
  } catch {
    throw new ApiError(400, "INVALID_OAUTH_STATE", "Invalid OAuth state");
  }
}

export { safeNextPath, webRedirect };
