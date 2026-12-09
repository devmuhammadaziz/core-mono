import { Elysia, t } from "elysia";
import { env } from "../../config/env";
import { ApiError } from "../../lib/api-error";
import { verifyAdminAccessToken } from "../../lib/jwt-admin";
import { handleRouteError } from "../bot/bot.errors";
import { assertAdmin, requireAdminPlugin } from "../../plugins/require-admin";
import {
  changeAdminPassword,
  getAdminMe,
  listAdminSessions,
  loginAdmin,
  logoutAdmin,
  refreshAdminSession,
  revokeAdminSession,
  revokeAllAdminSessions,
  updateAdminProfile,
  updateAdminTelegram,
} from "./admin-auth.service";

const ACCESS_COOKIE = "jayla_admin_access";
const REFRESH_COOKIE = "jayla_admin_refresh";
const ACCESS_MAX_AGE = 15 * 60;
const REFRESH_MAX_AGE = 30 * 24 * 60 * 60;

const strict = { additionalProperties: false } as const;

function cookiePair(name: string, value: string, maxAge: number, path: string): string {
  const secure = env.NODE_ENV === "production" ? "; Secure" : "";
  return `${name}=${encodeURIComponent(value)}; HttpOnly; SameSite=Lax; Path=${path}; Max-Age=${maxAge}${secure}`;
}

type HeaderSetter = { headers: { [key: string]: string | number | string[] | undefined } };

function writeAuthCookies(set: HeaderSetter, accessToken: string, refreshToken: string): void {
  set.headers["set-cookie"] = [
    cookiePair(ACCESS_COOKIE, accessToken, ACCESS_MAX_AGE, "/"),
    cookiePair(REFRESH_COOKIE, refreshToken, REFRESH_MAX_AGE, "/api/v1/admin/auth"),
  ];
}

function clearAuthCookies(set: HeaderSetter): void {
  const secure = env.NODE_ENV === "production" ? "; Secure" : "";
  set.headers["set-cookie"] = [
    `${ACCESS_COOKIE}=; HttpOnly; SameSite=Lax; Path=/; Max-Age=0${secure}`,
    `${REFRESH_COOKIE}=; HttpOnly; SameSite=Lax; Path=/api/v1/admin/auth; Max-Age=0${secure}`,
  ];
}

function readCookie(header: string | null, name: string): string | undefined {
  if (!header) {
    return undefined;
  }
  for (const part of header.split(";")) {
    const separator = part.indexOf("=");
    if (separator === -1) {
      continue;
    }
    if (part.slice(0, separator).trim() !== name) {
      continue;
    }
    try {
      const value = decodeURIComponent(part.slice(separator + 1).trim());
      return value || undefined;
    } catch {
      return undefined;
    }
  }
  return undefined;
}

function clientIp(
  server: { requestIP?: (request: Request) => { address: string } | null } | null | undefined,
  request: Request,
): string {
  const address = server?.requestIP?.(request)?.address;
  return address ? address.slice(0, 64) : "unknown";
}

function requestMeta(
  request: Request,
  server: { requestIP?: (request: Request) => { address: string } | null } | null | undefined,
) {
  return {
    ip: clientIp(server, request),
    userAgent: request.headers.get("user-agent") ?? undefined,
  };
}

const loginBody = t.Object(
  {
    username: t.String({ minLength: 1, maxLength: 64 }),
    password: t.String({ minLength: 1, maxLength: 128 }),
  },
  strict,
);

const refreshBody = t.Object(
  {
    refreshToken: t.Optional(t.String({ minLength: 20, maxLength: 512 })),
  },
  strict,
);

const passwordBody = t.Object(
  {
    currentPassword: t.String({ minLength: 1, maxLength: 128 }),
    newPassword: t.String({ minLength: 10, maxLength: 128 }),
  },
  strict,
);

const profileBody = t.Object(
  {
    username: t.String({ minLength: 3, maxLength: 32 }),
    currentPassword: t.String({ minLength: 1, maxLength: 128 }),
  },
  strict,
);

const telegramBody = t.Object(
  {
    telegramId: t.Number({ minimum: 1, maximum: Number.MAX_SAFE_INTEGER }),
  },
  strict,
);

const sessionParams = t.Object({
  id: t.String({ minLength: 24, maxLength: 24, pattern: "^[a-fA-F0-9]{24}$" }),
});

const adminAuthPublic = new Elysia({ prefix: "/api/v1/admin/auth", normalize: false })
  .onBeforeHandle(({ set }) => {
    set.headers["cache-control"] = "no-store";
  })
  .post(
        "/login",
        async ({ body, request, server, set }) => {
          try {
            const result = await loginAdmin(body.username, body.password, requestMeta(request, server));
            writeAuthCookies(set, result.accessToken, result.refreshToken);
            return { data: result };
          } catch (error) {
            return handleRouteError(error);
          }
        },
        { body: loginBody },
      )
      .post(
        "/refresh",
        async ({ body, request, server, set }) => {
          try {
            const refreshToken = body.refreshToken ?? readCookie(request.headers.get("cookie"), REFRESH_COOKIE);
            if (!refreshToken) {
              throw new ApiError(401, "INVALID_REFRESH", "Refresh token is invalid");
            }
            const result = await refreshAdminSession(refreshToken, requestMeta(request, server));
            writeAuthCookies(set, result.accessToken, result.refreshToken);
            return { data: result };
          } catch (error) {
            return handleRouteError(error);
          }
        },
        { body: refreshBody },
      )
      .post(
        "/logout",
        async ({ body, request, server, set }) => {
          clearAuthCookies(set);
          try {
            let sessionId: string | undefined;
            const header = request.headers.get("authorization") ?? "";
            if (header.startsWith("Bearer ")) {
              try {
                sessionId = verifyAdminAccessToken(header.slice("Bearer ".length).trim()).sid;
              } catch {
                sessionId = undefined;
              }
            }
            const refreshToken = body.refreshToken ?? readCookie(request.headers.get("cookie"), REFRESH_COOKIE);
            await logoutAdmin({ refreshToken, sessionId, ...requestMeta(request, server) });
            return { data: { loggedOut: true } };
          } catch (error) {
            return handleRouteError(error);
          }
        },
        { body: refreshBody },
      );

const adminAuthProtected = new Elysia({ prefix: "/api/v1/admin/auth", normalize: false })
  .onBeforeHandle(({ set }) => {
    set.headers["cache-control"] = "no-store";
  })
  .use(requireAdminPlugin())
  .get("/me", async ({ admin }) => {
        try {
          const current = assertAdmin(admin);
          return { data: await getAdminMe(current.id) };
        } catch (error) {
          return handleRouteError(error);
        }
      })
      .get("/sessions", async ({ admin }) => {
        try {
          const current = assertAdmin(admin);
          return { data: await listAdminSessions(current.id, current.sessionId) };
        } catch (error) {
          return handleRouteError(error);
        }
      })
      .post("/sessions/revoke-all", async ({ admin, request, server }) => {
        try {
          const current = assertAdmin(admin);
          await revokeAllAdminSessions(current, requestMeta(request, server));
          return { data: { revoked: true } };
        } catch (error) {
          return handleRouteError(error);
        }
      })
      .post(
        "/sessions/:id/revoke",
        async ({ admin, params, request, server }) => {
          try {
            const current = assertAdmin(admin);
            await revokeAdminSession(current, params.id, requestMeta(request, server));
            return { data: { revoked: true } };
          } catch (error) {
            return handleRouteError(error);
          }
        },
        { params: sessionParams },
      )
      .patch(
        "/profile",
        async ({ admin, body, request, server }) => {
          try {
            const current = assertAdmin(admin);
            const data = await updateAdminProfile(
              current,
              body.username,
              body.currentPassword,
              requestMeta(request, server),
            );
            return { data };
          } catch (error) {
            return handleRouteError(error);
          }
        },
        { body: profileBody },
      )
      .post(
        "/change-password",
        async ({ admin, body, request, server, set }) => {
          try {
            const current = assertAdmin(admin);
            const result = await changeAdminPassword(
              current,
              body.currentPassword,
              body.newPassword,
              requestMeta(request, server),
            );
            writeAuthCookies(set, result.accessToken, result.refreshToken);
            return { data: result };
          } catch (error) {
            return handleRouteError(error);
          }
        },
        { body: passwordBody },
      )
      .patch(
        "/me/telegram",
        async ({ admin, body, request, server }) => {
          try {
            const current = assertAdmin(admin);
            const data = await updateAdminTelegram(
              current,
              body.telegramId,
              requestMeta(request, server),
            );
            return { data };
          } catch (error) {
            return handleRouteError(error);
          }
        },
        { body: telegramBody },
      );

export const adminAuthRoutes = new Elysia().use(adminAuthPublic).use(adminAuthProtected);
