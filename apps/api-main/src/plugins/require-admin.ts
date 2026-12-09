import { Elysia } from "elysia";
import type { AdminRole } from "@core/shared-types";
import { errorBody } from "../lib/api-error";
import { AdminTokenError, verifyAdminAccessToken } from "../lib/jwt-admin";
import { ApiError } from "../lib/api-error";
import { loadAdminSession } from "../modules/admin-auth/admin-session-cache";

export type AdminPrincipal = {
  id: string;
  sessionId: string;
  username: string;
  role: AdminRole;
  mustChangePassword: boolean;
};

type AuthFailure = { status: number; body: ReturnType<typeof errorBody> };

const PASSWORD_CHANGE_ALLOWLIST = new Set([
  "GET /api/v1/admin/auth/me",
  "POST /api/v1/admin/auth/logout",
  "POST /api/v1/admin/auth/change-password",
  "GET /api/v1/admin/auth/sessions",
  "POST /api/v1/admin/auth/sessions/revoke-all",
]);

export function isPasswordChangeAllowlisted(method: string, pathname: string): boolean {
  const path = pathname.length > 1 && pathname.endsWith("/") ? pathname.slice(0, -1) : pathname;
  const key = `${method.toUpperCase()} ${path}`;
  if (PASSWORD_CHANGE_ALLOWLIST.has(key)) {
    return true;
  }
  return method.toUpperCase() === "POST" && /^\/api\/v1\/admin\/auth\/sessions\/[a-fA-F0-9]{24}\/revoke$/.test(path);
}

function bearerToken(request: Request): string {
  const header = request.headers.get("authorization") ?? "";
  if (!header.startsWith("Bearer ")) {
    return "";
  }
  return header.slice("Bearer ".length).trim();
}

export function assertAdmin(admin: AdminPrincipal | null): AdminPrincipal {
  if (!admin) {
    throw new ApiError(401, "UNAUTHORIZED", "Authentication required");
  }
  return admin;
}

export function requireAdminPlugin() {
  return new Elysia()
    .derive({ as: "scoped" }, async ({ request }): Promise<{ admin: AdminPrincipal | null; adminAuthFailure: AuthFailure | null }> => {
      const token = bearerToken(request);
      if (!token) {
        return {
          admin: null,
          adminAuthFailure: { status: 401, body: errorBody("UNAUTHORIZED", "Authentication required") },
        };
      }

      try {
        const claims = verifyAdminAccessToken(token);
        const session = await loadAdminSession(claims.sid);
        if (!session || session.adminId !== claims.sub) {
          return {
            admin: null,
            adminAuthFailure: { status: 401, body: errorBody("UNAUTHORIZED", "Authentication required") },
          };
        }
        if (session.revoked || session.expiresAtMs <= Date.now()) {
          return {
            admin: null,
            adminAuthFailure: { status: 401, body: errorBody("SESSION_REVOKED", "Session is no longer active") },
          };
        }
        if (session.disabled) {
          return {
            admin: null,
            adminAuthFailure: { status: 403, body: errorBody("ACCOUNT_DISABLED", "This account is disabled") },
          };
        }

        return {
          admin: {
            id: session.adminId,
            sessionId: claims.sid,
            username: session.username,
            role: session.role,
            mustChangePassword: session.mustChangePassword,
          },
          adminAuthFailure: null,
        };
      } catch (error) {
        if (error instanceof AdminTokenError && error.reason === "expired") {
          return {
            admin: null,
            adminAuthFailure: { status: 401, body: errorBody("TOKEN_EXPIRED", "Access token expired") },
          };
        }
        return {
          admin: null,
          adminAuthFailure: { status: 401, body: errorBody("UNAUTHORIZED", "Authentication required") },
        };
      }
    })
    .onBeforeHandle({ as: "scoped" }, ({ admin, adminAuthFailure, request, set }) => {
      if (!admin || adminAuthFailure) {
        set.status = adminAuthFailure?.status ?? 401;
        return adminAuthFailure?.body ?? errorBody("UNAUTHORIZED", "Authentication required");
      }

      if (admin.mustChangePassword) {
        const pathname = new URL(request.url).pathname;
        if (!isPasswordChangeAllowlisted(request.method, pathname)) {
          set.status = 403;
          return errorBody("PASSWORD_CHANGE_REQUIRED", "Change your password before continuing");
        }
      }
    });
}
