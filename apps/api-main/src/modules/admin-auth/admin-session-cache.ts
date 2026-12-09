import mongoose from "mongoose";
import { ADMIN_ROLES, type AdminRole } from "@core/shared-types";
import { AdminSessionModel } from "../../models/AdminSession";
import { AdminUserModel } from "../../models/AdminUser";

const CACHE_MS = 30_000;
const CACHE_MAX = 5_000;

export type LoadedAdminSession = {
  missing: false;
  revoked: boolean;
  expiresAtMs: number;
  adminId: string;
  disabled: boolean;
  mustChangePassword: boolean;
  role: AdminRole;
  username: string;
  cachedAt: number;
};

type CacheRecord = LoadedAdminSession | { missing: true; cachedAt: number };

const cache = new Map<string, CacheRecord>();

export function invalidateAdminSessionCache(sessionId?: string): void {
  if (sessionId) {
    cache.delete(sessionId);
    return;
  }
  cache.clear();
}

function remember(sessionId: string, record: CacheRecord): void {
  if (cache.size >= CACHE_MAX) {
    const oldest = cache.keys().next().value;
    if (oldest) {
      cache.delete(oldest);
    }
  }
  cache.set(sessionId, record);
}

function asRole(value: unknown): AdminRole {
  if (typeof value === "string" && (ADMIN_ROLES as readonly string[]).includes(value)) {
    return value as AdminRole;
  }
  return "owner";
}

export async function loadAdminSession(sessionId: string): Promise<LoadedAdminSession | null> {
  const cached = cache.get(sessionId);
  if (cached && Date.now() - cached.cachedAt < CACHE_MS) {
    return cached.missing ? null : cached;
  }

  if (!mongoose.isValidObjectId(sessionId)) {
    return null;
  }

  const session = await AdminSessionModel.findById(sessionId).lean();
  if (!session) {
    remember(sessionId, { missing: true, cachedAt: Date.now() });
    return null;
  }

  const user = await AdminUserModel.findById(session.adminId).lean();
  if (!user || typeof user.username !== "string") {
    remember(sessionId, { missing: true, cachedAt: Date.now() });
    return null;
  }

  const loaded: LoadedAdminSession = {
    missing: false,
    revoked: Boolean(session.revokedAt),
    expiresAtMs: new Date(session.expiresAt).getTime(),
    adminId: String(user._id),
    disabled: Boolean(user.disabled),
    mustChangePassword: Boolean(user.mustChangePassword),
    role: asRole(user.role),
    username: user.username,
    cachedAt: Date.now(),
  };
  remember(sessionId, loaded);
  return loaded;
}
