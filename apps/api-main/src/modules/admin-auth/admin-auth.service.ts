import { createHash, randomBytes } from "node:crypto";
import mongoose from "mongoose";
import type { AdminLoginResult, AdminRole, AdminSessionDTO, AdminUserDTO } from "@core/shared-types";
import { ADMIN_ROLES } from "@core/shared-types";
import { env } from "../../config/env";
import { ApiError } from "../../lib/api-error";
import { writeAuditLog } from "../../lib/audit";
import { signAdminAccessToken } from "../../lib/jwt-admin";
import { consumeLoginAttempt, isAccountLocked, nextLockState } from "../../lib/login-guard";
import { checkPasswordPolicy, passwordPolicyMessage } from "../../lib/password-policy";
import { AdminSessionModel } from "../../models/AdminSession";
import { AdminUserModel, type AdminUserDocument } from "../../models/AdminUser";
import { invalidateAdminSessionCache } from "./admin-session-cache";

const REFRESH_TTL_MS = 30 * 24 * 60 * 60 * 1000;
const INVALID_LOGIN = "Invalid username or password";
const ARGON = { algorithm: "argon2id" as const, memoryCost: 19_456, timeCost: 2 };
const DEFAULT_ADMIN_USERNAME = "admin";
const DEFAULT_ADMIN_PASSWORD = "demo1234";
const USERNAME_RE = /^[a-z0-9._-]{3,32}$/;

export type RequestMeta = {
  ip?: string;
  userAgent?: string;
};

type SessionActor = {
  id: string;
  username: string;
};

let dummyHash: Promise<string> | null = null;

function asRole(value: unknown): AdminRole {
  if (typeof value === "string" && (ADMIN_ROLES as readonly string[]).includes(value)) {
    return value as AdminRole;
  }
  return "owner";
}

function clip(value: string | undefined, max: number): string | undefined {
  if (!value) {
    return undefined;
  }
  const trimmed = value.replace(/[\r\n\0]/g, " ").trim();
  return trimmed ? trimmed.slice(0, max) : undefined;
}

function metaOf(meta: RequestMeta): { ip?: string; userAgent?: string } {
  return { ip: clip(meta.ip, 64), userAgent: clip(meta.userAgent, 256) };
}

function hashRefreshToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

function normalizeUsername(value: string): string {
  return value.normalize("NFKC").trim().toLowerCase();
}

function isDuplicateKey(error: unknown): boolean {
  return typeof error === "object" && error !== null && "code" in error && error.code === 11000;
}

async function dummyVerify(password: string): Promise<void> {
  dummyHash ??= Bun.password.hash("not-a-real-admin-password", ARGON);
  await Bun.password.verify(password, await dummyHash);
}

function toAdminUserDTO(user: {
  _id: mongoose.Types.ObjectId;
  username: string;
  role: unknown;
  telegramId?: number | null;
  mustChangePassword: boolean;
  disabled: boolean;
  lastLoginAt?: Date | null;
  createdAt?: Date | null;
}): AdminUserDTO {
  return {
    id: String(user._id),
    username: user.username,
    role: asRole(user.role),
    ...(typeof user.telegramId === "number" ? { telegramId: user.telegramId } : {}),
    mustChangePassword: user.mustChangePassword,
    disabled: user.disabled,
    ...(user.lastLoginAt ? { lastLoginAt: user.lastLoginAt.toISOString() } : {}),
    createdAt: (user.createdAt ?? new Date()).toISOString(),
  };
}

async function createSession(
  adminId: mongoose.Types.ObjectId,
  meta: RequestMeta,
  familyId?: string,
): Promise<{ id: string; refreshToken: string }> {
  const refreshToken = randomBytes(32).toString("base64url");
  const now = new Date();
  const session = await AdminSessionModel.create({
    adminId,
    refreshTokenHash: hashRefreshToken(refreshToken),
    familyId: familyId ?? randomBytes(16).toString("hex"),
    ip: clip(meta.ip, 64),
    userAgent: clip(meta.userAgent, 256),
    createdAt: now,
    lastUsedAt: now,
    expiresAt: new Date(now.getTime() + REFRESH_TTL_MS),
  });
  return { id: String(session._id), refreshToken };
}

async function issueLoginResult(
  user: AdminUserDocument,
  meta: RequestMeta,
  familyId?: string,
): Promise<{ result: AdminLoginResult; sessionId: string }> {
  const session = await createSession(user._id, meta, familyId);
  const accessToken = signAdminAccessToken({
    sub: String(user._id),
    sid: session.id,
    role: asRole(user.role),
    mustChangePassword: user.mustChangePassword,
  });
  return {
    sessionId: session.id,
    result: {
      accessToken,
      refreshToken: session.refreshToken,
      mustChangePassword: user.mustChangePassword,
      user: toAdminUserDTO(user),
    },
  };
}

async function requireAdminUser(adminId: string): Promise<AdminUserDocument> {
  if (!mongoose.isValidObjectId(adminId)) {
    throw new ApiError(401, "UNAUTHORIZED", "Authentication required");
  }
  const user = await AdminUserModel.findById(adminId);
  if (!user || user.disabled) {
    throw new ApiError(401, "UNAUTHORIZED", "Authentication required");
  }
  return user;
}

async function invalidateSessionsForAdmin(adminId: mongoose.Types.ObjectId): Promise<void> {
  const sessions = await AdminSessionModel.find({ adminId }).select("_id").lean();
  for (const session of sessions) {
    invalidateAdminSessionCache(String(session._id));
  }
}

export async function seedDefaultAdmin(): Promise<{ created: boolean; username?: string }> {
  const existing = await AdminUserModel.countDocuments();
  if (existing > 0) {
    return { created: false };
  }
  if (env.NODE_ENV === "production" && !env.ALLOW_DEFAULT_ADMIN) {
    return { created: false };
  }

  const passwordHash = await Bun.password.hash(DEFAULT_ADMIN_PASSWORD, ARGON);
  try {
    await AdminUserModel.create({
      username: DEFAULT_ADMIN_USERNAME,
      passwordHash,
      role: "owner",
      mustChangePassword: true,
      disabled: false,
      failedLogins: 0,
    });
  } catch (error) {
    if (isDuplicateKey(error)) {
      return { created: false };
    }
    throw error;
  }

  console.warn(
    `[api-main] seeded default admin username=${DEFAULT_ADMIN_USERNAME} password=${DEFAULT_ADMIN_PASSWORD}. Password change is required on first login.`,
  );
  return { created: true, username: DEFAULT_ADMIN_USERNAME };
}

export async function loginAdmin(
  usernameRaw: string,
  password: string,
  meta: RequestMeta,
): Promise<AdminLoginResult> {
  const rate = consumeLoginAttempt(meta.ip || "unknown");
  if (!rate.allowed) {
    throw new ApiError(429, "RATE_LIMITED", "Too many login attempts. Try again in a minute.");
  }

  const username = normalizeUsername(usernameRaw);
  if (!USERNAME_RE.test(username)) {
    await dummyVerify(password);
    throw new ApiError(401, "INVALID_CREDENTIALS", INVALID_LOGIN);
  }

  const user = await AdminUserModel.findOne({ username }).select("+passwordHash");
  if (!user?.passwordHash) {
    await dummyVerify(password);
    throw new ApiError(401, "INVALID_CREDENTIALS", INVALID_LOGIN);
  }

  if (!user.disabled && isAccountLocked(user.lockedUntil)) {
    throw new ApiError(429, "ACCOUNT_LOCKED", "Too many attempts. Try again in 15 minutes.");
  }

  const passwordOk = await Bun.password.verify(password, user.passwordHash);
  if (!passwordOk) {
    if (!user.disabled) {
      const base = user.lockedUntil && user.lockedUntil.getTime() <= Date.now() ? 0 : user.failedLogins;
      const next = nextLockState(base);
      const failedLogins = next.failedLogins;
      await AdminUserModel.updateOne(
        { _id: user._id },
        next.lockedUntil
          ? { $set: { failedLogins, lockedUntil: next.lockedUntil } }
          : { $set: { failedLogins }, $unset: { lockedUntil: 1 } },
      );
      await writeAuditLog({
        actorId: String(user._id),
        actorName: user.username,
        action: "auth.login_failed",
        ...metaOf(meta),
      });
    }
    throw new ApiError(401, "INVALID_CREDENTIALS", INVALID_LOGIN);
  }

  if (user.disabled) {
    await writeAuditLog({
      actorId: String(user._id),
      actorName: user.username,
      action: "auth.login_blocked",
      meta: { reason: "disabled" },
      ...metaOf(meta),
    });
    throw new ApiError(401, "INVALID_CREDENTIALS", INVALID_LOGIN);
  }

  const now = new Date();
  await AdminUserModel.updateOne(
    { _id: user._id },
    { $set: { failedLogins: 0, lastLoginAt: now }, $unset: { lockedUntil: 1 } },
  );
  user.lastLoginAt = now;
  user.failedLogins = 0;

  const issued = await issueLoginResult(user, meta);
  await writeAuditLog({
    actorId: String(user._id),
    actorName: user.username,
    action: "auth.login",
    targetType: "session",
    targetId: issued.sessionId,
    ...metaOf(meta),
  });
  return issued.result;
}

export async function refreshAdminSession(refreshToken: string, meta: RequestMeta): Promise<AdminLoginResult> {
  const session = await AdminSessionModel.findOne({ refreshTokenHash: hashRefreshToken(refreshToken) });
  if (!session) {
    throw new ApiError(401, "INVALID_REFRESH", "Refresh token is invalid");
  }

  if (session.revokedAt) {
    const rotatedRecently =
      session.revokeReason === "rotated" && Date.now() - session.revokedAt.getTime() < 10_000;
    if (!rotatedRecently) {
      await revokeRefreshFamily(session.familyId, String(session._id));
      await writeAuditLog({
        actorId: String(session.adminId),
        actorName: "admin",
        action: "auth.refresh_reuse",
        targetType: "session",
        targetId: String(session._id),
        ...metaOf(meta),
      });
      throw new ApiError(401, "REFRESH_REUSE", "Refresh token reuse detected");
    }
    throw new ApiError(401, "INVALID_REFRESH", "Refresh token is invalid");
  }

  const now = new Date();
  const claimed = await AdminSessionModel.findOneAndUpdate(
    { _id: session._id, revokedAt: null, expiresAt: { $gt: now } },
    { $set: { revokedAt: now, revokeReason: "rotated", lastUsedAt: now } },
  );
  if (!claimed) {
    throw new ApiError(401, "INVALID_REFRESH", "Refresh token is invalid");
  }

  const user = await AdminUserModel.findById(claimed.adminId);
  if (!user || user.disabled) {
    invalidateAdminSessionCache(String(claimed._id));
    throw new ApiError(401, "INVALID_REFRESH", "Refresh token is invalid");
  }

  const issued = await issueLoginResult(user, meta, claimed.familyId);
  await AdminSessionModel.updateOne(
    { _id: claimed._id },
    { $set: { replacedById: new mongoose.Types.ObjectId(issued.sessionId) } },
  );
  invalidateAdminSessionCache(String(claimed._id));
  await writeAuditLog({
    actorId: String(user._id),
    actorName: user.username,
    action: "auth.refresh",
    targetType: "session",
    targetId: issued.sessionId,
    ...metaOf(meta),
  });
  return issued.result;
}

async function revokeRefreshFamily(familyId: string, presentedSessionId: string): Promise<void> {
  const family = await AdminSessionModel.find({ familyId, revokedAt: null }).select("_id").lean();
  await AdminSessionModel.updateMany(
    { familyId, revokedAt: null },
    { $set: { revokedAt: new Date(), revokeReason: "reuse" } },
  );
  for (const member of family) {
    invalidateAdminSessionCache(String(member._id));
  }
  invalidateAdminSessionCache(presentedSessionId);
}

export async function logoutAdmin(
  input: { refreshToken?: string; sessionId?: string } & RequestMeta,
): Promise<void> {
  const refreshToken = input.refreshToken?.trim();
  const byRefresh = refreshToken
    ? await AdminSessionModel.findOne({ refreshTokenHash: hashRefreshToken(refreshToken) })
    : null;
  const session =
    byRefresh ??
    (input.sessionId && mongoose.isValidObjectId(input.sessionId)
      ? await AdminSessionModel.findById(input.sessionId)
      : null);

  if (!session) {
    throw new ApiError(401, "UNAUTHORIZED", "Authentication required");
  }
  if (!session.revokedAt) {
    session.revokedAt = new Date();
    session.revokeReason = "logout";
    await session.save();
    invalidateAdminSessionCache(String(session._id));
    await writeAuditLog({
      actorId: String(session.adminId),
      actorName: "admin",
      action: "auth.logout",
      targetType: "session",
      targetId: String(session._id),
      ...metaOf(input),
    });
  }
}

export async function getAdminMe(adminId: string): Promise<AdminUserDTO> {
  return toAdminUserDTO(await requireAdminUser(adminId));
}

export async function listAdminSessions(adminId: string, currentSessionId: string): Promise<AdminSessionDTO[]> {
  if (!mongoose.isValidObjectId(adminId)) {
    throw new ApiError(401, "UNAUTHORIZED", "Authentication required");
  }
  const sessions = await AdminSessionModel.find({ adminId }).sort({ createdAt: -1 }).limit(50).lean();

  return sessions.map((session) => ({
    id: String(session._id),
    adminId: String(session.adminId),
    ip: session.ip ?? undefined,
    userAgent: session.userAgent ?? undefined,
    createdAt: new Date(session.createdAt).toISOString(),
    lastUsedAt: new Date(session.lastUsedAt).toISOString(),
    expiresAt: new Date(session.expiresAt).toISOString(),
    revokedAt: session.revokedAt ? new Date(session.revokedAt).toISOString() : undefined,
    current: String(session._id) === currentSessionId,
  }));
}

async function revokeOwnedSession(
  actor: SessionActor,
  sessionId: string,
  reason: string,
  meta: RequestMeta,
): Promise<void> {
  if (!mongoose.isValidObjectId(sessionId)) {
    throw new ApiError(404, "SESSION_NOT_FOUND", "Session not found");
  }
  const session = await AdminSessionModel.findOne({ _id: sessionId, adminId: actor.id });
  if (!session) {
    throw new ApiError(404, "SESSION_NOT_FOUND", "Session not found");
  }
  if (!session.revokedAt) {
    session.revokedAt = new Date();
    session.revokeReason = reason;
    await session.save();
    invalidateAdminSessionCache(String(session._id));
  }
  await writeAuditLog({
    actorId: actor.id,
    actorName: actor.username,
    action: "auth.session_revoked",
    targetType: "session",
    targetId: String(session._id),
    ...metaOf(meta),
  });
}

export async function revokeAdminSession(actor: SessionActor, sessionId: string, meta: RequestMeta): Promise<void> {
  await revokeOwnedSession(actor, sessionId, "revoke", meta);
}

export async function revokeAllAdminSessions(actor: SessionActor, meta: RequestMeta): Promise<void> {
  if (!mongoose.isValidObjectId(actor.id)) {
    throw new ApiError(401, "UNAUTHORIZED", "Authentication required");
  }
  const active = await AdminSessionModel.find({ adminId: actor.id, revokedAt: null }).select("_id").lean();
  const now = new Date();
  await AdminSessionModel.updateMany(
    { adminId: actor.id, revokedAt: null },
    { $set: { revokedAt: now, revokeReason: "revoke_all" } },
  );
  for (const session of active) {
    invalidateAdminSessionCache(String(session._id));
  }
  await writeAuditLog({
    actorId: actor.id,
    actorName: actor.username,
    action: "auth.sessions_revoked",
    meta: { count: active.length },
    ...metaOf(meta),
  });
}

export async function updateAdminProfile(
  actor: SessionActor,
  usernameRaw: string,
  currentPassword: string,
  meta: RequestMeta,
): Promise<AdminUserDTO> {
  const username = normalizeUsername(usernameRaw);
  if (!USERNAME_RE.test(username)) {
    throw new ApiError(422, "INVALID_USERNAME", "Username must be 3-32 characters: a-z, 0-9, dot, underscore, or hyphen");
  }
  if (!mongoose.isValidObjectId(actor.id)) {
    throw new ApiError(401, "UNAUTHORIZED", "Authentication required");
  }

  const user = await AdminUserModel.findById(actor.id).select("+passwordHash");
  if (!user?.passwordHash || user.disabled) {
    throw new ApiError(401, "UNAUTHORIZED", "Authentication required");
  }
  const currentOk = await Bun.password.verify(currentPassword, user.passwordHash);
  if (!currentOk) {
    throw new ApiError(401, "INVALID_PASSWORD", "Current password is incorrect");
  }

  if (username !== user.username) {
    const taken = await AdminUserModel.exists({ username, _id: { $ne: user._id } });
    if (taken) {
      throw new ApiError(409, "USERNAME_TAKEN", "Username is already taken");
    }
    let updated: AdminUserDocument | null;
    try {
      updated = await AdminUserModel.findOneAndUpdate(
        { _id: user._id, disabled: false },
        { $set: { username } },
        { new: true },
      );
    } catch (error) {
      if (isDuplicateKey(error)) {
        throw new ApiError(409, "USERNAME_TAKEN", "Username is already taken");
      }
      throw error;
    }
    if (!updated) {
      throw new ApiError(401, "UNAUTHORIZED", "Authentication required");
    }
    user.username = updated.username;
    await invalidateSessionsForAdmin(user._id);
  }

  await writeAuditLog({
    actorId: actor.id,
    actorName: user.username,
    action: "auth.profile_updated",
    targetType: "admin",
    targetId: actor.id,
    meta: { field: "username" },
    ...metaOf(meta),
  });
  return toAdminUserDTO(user);
}

export async function updateAdminTelegram(
  actor: SessionActor,
  telegramId: number,
  meta: RequestMeta,
): Promise<AdminUserDTO> {
  if (!Number.isSafeInteger(telegramId) || telegramId < 1) {
    throw new ApiError(422, "INVALID_TELEGRAM", "Telegram id must be a positive number");
  }
  if (!mongoose.isValidObjectId(actor.id)) {
    throw new ApiError(401, "UNAUTHORIZED", "Authentication required");
  }

  const taken = await AdminUserModel.exists({
    telegramId,
    _id: { $ne: new mongoose.Types.ObjectId(actor.id) },
  });
  if (taken) {
    throw new ApiError(409, "TELEGRAM_TAKEN", "Telegram id is already linked");
  }

  let user: AdminUserDocument | null;
  try {
    user = await AdminUserModel.findOneAndUpdate(
      { _id: actor.id, disabled: false },
      { $set: { telegramId } },
      { new: true },
    );
  } catch (error) {
    if (isDuplicateKey(error)) {
      throw new ApiError(409, "TELEGRAM_TAKEN", "Telegram id is already linked");
    }
    throw error;
  }
  if (!user) {
    throw new ApiError(401, "UNAUTHORIZED", "Authentication required");
  }

  await writeAuditLog({
    actorId: actor.id,
    actorName: actor.username,
    action: "auth.telegram_updated",
    targetType: "admin",
    targetId: actor.id,
    ...metaOf(meta),
  });
  return toAdminUserDTO(user);
}

export async function changeAdminPassword(
  actor: SessionActor,
  currentPassword: string,
  newPassword: string,
  meta: RequestMeta,
): Promise<AdminLoginResult> {
  if (!mongoose.isValidObjectId(actor.id)) {
    throw new ApiError(401, "UNAUTHORIZED", "Authentication required");
  }
  const user = await AdminUserModel.findById(actor.id).select("+passwordHash");
  if (!user?.passwordHash || user.disabled) {
    throw new ApiError(401, "UNAUTHORIZED", "Authentication required");
  }

  const currentOk = await Bun.password.verify(currentPassword, user.passwordHash);
  if (!currentOk) {
    throw new ApiError(401, "INVALID_PASSWORD", "Current password is incorrect");
  }

  const policy = checkPasswordPolicy(newPassword, user.username, { currentPassword });
  if (!policy.ok) {
    throw new ApiError(422, policy.code, passwordPolicyMessage(policy.code));
  }

  const now = new Date();
  const passwordHash = await Bun.password.hash(newPassword, ARGON);
  await AdminUserModel.updateOne(
    { _id: user._id },
    {
      $set: {
        passwordHash,
        mustChangePassword: false,
        failedLogins: 0,
      },
      $unset: { lockedUntil: 1 },
    },
  );

  const active = await AdminSessionModel.find({ adminId: user._id, revokedAt: null }).select("_id").lean();
  await AdminSessionModel.updateMany(
    { adminId: user._id, revokedAt: null },
    { $set: { revokedAt: now, revokeReason: "password_change" } },
  );
  for (const session of active) {
    invalidateAdminSessionCache(String(session._id));
  }

  user.mustChangePassword = false;
  user.passwordHash = passwordHash;
  user.failedLogins = 0;
  const issued = await issueLoginResult(user, meta);
  await writeAuditLog({
    actorId: String(user._id),
    actorName: user.username,
    action: "auth.password_changed",
    targetType: "session",
    targetId: issued.sessionId,
    ...metaOf(meta),
  });
  return issued.result;
}
