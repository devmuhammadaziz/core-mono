import { Elysia, t } from "elysia";
import { env } from "../../config/env";
import { ApiError, errorBody } from "../../lib/api-error";
import { consumeRateLimit } from "../../lib/rate-limit";
import { verifyServiceToken } from "../bot/bot.auth";
import {
  clearOauthCookie,
  clearUserAuthCookies,
  GOOGLE_OAUTH_COOKIE,
  readCookie,
  USER_ACCESS_COOKIE,
  USER_REFRESH_COOKIE,
  writeOauthCookie,
  writeUserAuthCookies,
} from "./user-auth.cookies";
import { buildGoogleAuthorizeUrl, exchangeGoogleCode } from "./google-oauth";
import {
  completeOnboarding,
  completeTelegramLogin,
  createPkcePair,
  createSupportMessage,
  decodeOauthStatePayload,
  encodeOauthStatePayload,
  getUserFromAccessToken,
  issueSessionForUser,
  listFavoriteIds,
  logoutUserSession,
  pollTelegramLogin,
  redirectAfterAuth,
  refreshUserSession,
  startTelegramLogin,
  toggleFavorite,
  updateUserProfile,
  upsertGoogleUser,
  webRedirect,
} from "./user-auth.service";
import { toPublicUserDTO } from "./user-auth.dto";
import { USER_LANGUAGES, USER_TYPES } from "../../models/User";

type HeaderSetter = {
  headers: { [key: string]: string | number | string[] | undefined };
  status?: number | string;
  redirect?: string;
};

const strict = { additionalProperties: false } as const;

function clientIp(
  server: { requestIP?: (request: Request) => { address: string } | null } | null | undefined,
  request: Request,
): string {
  return server?.requestIP?.(request)?.address?.slice(0, 64) || "unknown";
}

/** Elysia `set.redirect` is unreliable here — return a real 302 and keep Set-Cookie. */
function redirectWithCookies(set: HeaderSetter, location: string): Response {
  const headers = new Headers({ Location: location });
  const cookie = set.headers["set-cookie"];
  if (Array.isArray(cookie)) {
    for (const value of cookie) headers.append("Set-Cookie", String(value));
  } else if (typeof cookie === "string" && cookie) {
    headers.append("Set-Cookie", cookie);
  }
  // Prevent Elysia from appending the same Set-Cookie again from `set.headers`.
  delete set.headers["set-cookie"];
  return new Response(null, { status: 302, headers });
}

function handleError(error: unknown, set: HeaderSetter) {
  if (error instanceof ApiError) {
    set.headers["content-type"] = "application/json";
    return new Response(JSON.stringify(errorBody(error.code, error.message)), {
      status: error.status,
    });
  }
  console.error("[user-auth]", error);
  return new Response(JSON.stringify(errorBody("INTERNAL", "Something went wrong")), {
    status: 500,
  });
}

async function requireUser(request: Request) {
  const token = readCookie(request.headers.get("cookie"), USER_ACCESS_COOKIE);
  if (!token) throw new ApiError(401, "UNAUTHORIZED", "Sign in required");
  const user = await getUserFromAccessToken(token);
  if (!user) throw new ApiError(401, "UNAUTHORIZED", "Sign in required");
  return user;
}

export const userAuthRoutes = new Elysia({ name: "user-auth" })
  .get("/auth/google", ({ request, set, server, query }) => {
    try {
      const ip = clientIp(server, request);
      const rate = consumeRateLimit(`auth:google:${ip}`, 20, 60_000);
      if (!rate.allowed) {
        set.status = 429;
        return errorBody("RATE_LIMITED", "Too many requests");
      }
      const { verifier, challenge, state } = createPkcePair();
      const next = typeof query.next === "string" ? query.next : undefined;
      const cookiePayload = encodeOauthStatePayload({ state, verifier, next });
      writeOauthCookie(set, cookiePayload);
      const url = buildGoogleAuthorizeUrl({ state, codeChallenge: challenge });
      return redirectWithCookies(set, url);
    } catch (error) {
      return handleError(error, set);
    }
  })
  .get("/auth/google/callback", async ({ request, set, server, query }) => {
    try {
      const ip = clientIp(server, request);
      const rate = consumeRateLimit(`auth:google-cb:${ip}`, 30, 60_000);
      if (!rate.allowed) {
        return redirectWithCookies(set, webRedirect("/login?error=rate_limited"));
      }
      const code = typeof query.code === "string" ? query.code : "";
      const state = typeof query.state === "string" ? query.state : "";
      const oauthCookie = readCookie(request.headers.get("cookie"), GOOGLE_OAUTH_COOKIE);
      if (!code || !state || !oauthCookie) {
        return redirectWithCookies(set, webRedirect("/login?error=oauth"));
      }
      const payload = decodeOauthStatePayload(oauthCookie);
      if (payload.state !== state) {
        return redirectWithCookies(set, webRedirect("/login?error=oauth_state"));
      }
      clearOauthCookie(set);
      const profile = await exchangeGoogleCode({ code, codeVerifier: payload.verifier });
      const { user } = await upsertGoogleUser(profile);
      const session = await issueSessionForUser(user._id, {
        ip,
        userAgent: request.headers.get("user-agent") ?? undefined,
      });
      writeUserAuthCookies(set, session.accessToken, session.refreshToken);
      return redirectWithCookies(set, redirectAfterAuth(user, payload.next));
    } catch (error) {
      console.error("[google-callback]", error);
      return redirectWithCookies(set, webRedirect("/login?error=google"));
    }
  })
  .group("/api/v1/auth", (app) =>
    app
      .post("/telegram/start", async ({ request, set, server, body }) => {
        try {
          const ip = clientIp(server, request);
          const rate = consumeRateLimit(`auth:tg-start:${ip}`, 10, 60_000);
          if (!rate.allowed) {
            set.status = 429;
            return errorBody("RATE_LIMITED", "Too many requests");
          }
          let linkingUserId: string | undefined;
          try {
            const user = await requireUser(request);
            linkingUserId = String(user._id);
          } catch {
            linkingUserId = undefined;
          }
          const link = body && typeof body === "object" && "link" in body && body.link === true;
          const started = await startTelegramLogin(link ? linkingUserId : undefined);
          return { data: started };
        } catch (error) {
          return handleError(error, set);
        }
      }, {
        body: t.Optional(
          t.Object(
            {
              link: t.Optional(t.Boolean()),
            },
            strict,
          ),
        ),
      })
      .get("/telegram/status/:token", async ({ request, set, server, params }) => {
        try {
          const ip = clientIp(server, request);
          const rate = consumeRateLimit(`auth:tg-status:${ip}`, 60, 60_000);
          if (!rate.allowed) {
            set.status = 429;
            return errorBody("RATE_LIMITED", "Too many requests");
          }
          const result = await pollTelegramLogin(params.token, {
            ip,
            userAgent: request.headers.get("user-agent") ?? undefined,
          });
          if (result.status === "ready") {
            writeUserAuthCookies(set, result.accessToken, result.refreshToken);
            return {
              data: {
                status: "ready",
                user: result.user,
                redirectTo: result.redirectTo,
              },
            };
          }
          return { data: result };
        } catch (error) {
          return handleError(error, set);
        }
      })
      .post("/telegram/complete", async ({ request, set, body }) => {
        try {
          if (!verifyServiceToken(request.headers.get("x-service-token"))) {
            set.status = 401;
            return errorBody("UNAUTHORIZED", "Invalid service token");
          }
          const result = await completeTelegramLogin({
            token: body.token,
            telegramId: body.telegramId,
            phone: body.phone,
            username: body.username,
            firstName: body.firstName,
            lastName: body.lastName,
          });
          return { data: result };
        } catch (error) {
          return handleError(error, set);
        }
      }, {
        body: t.Object(
          {
            token: t.String({ minLength: 20, maxLength: 128 }),
            telegramId: t.Numeric(),
            phone: t.String({ minLength: 8, maxLength: 20 }),
            username: t.Optional(t.String({ maxLength: 64 })),
            firstName: t.Optional(t.String({ maxLength: 64 })),
            lastName: t.Optional(t.String({ maxLength: 64 })),
          },
          strict,
        ),
      })
      .get("/me", async ({ request, set }) => {
        try {
          const user = await requireUser(request);
          return { data: toPublicUserDTO(user) };
        } catch (error) {
          return handleError(error, set);
        }
      })
      .post("/logout", async ({ request, set }) => {
        try {
          const refresh = readCookie(request.headers.get("cookie"), USER_REFRESH_COOKIE);
          await logoutUserSession(refresh);
          clearUserAuthCookies(set);
          return { data: { ok: true } };
        } catch (error) {
          return handleError(error, set);
        }
      })
      .post("/refresh", async ({ request, set, server }) => {
        try {
          const refresh = readCookie(request.headers.get("cookie"), USER_REFRESH_COOKIE);
          if (!refresh) throw new ApiError(401, "UNAUTHORIZED", "Sign in required");
          const session = await refreshUserSession(refresh, {
            ip: clientIp(server, request),
            userAgent: request.headers.get("user-agent") ?? undefined,
          });
          writeUserAuthCookies(set, session.accessToken, session.refreshToken);
          return { data: { user: session.user } };
        } catch (error) {
          clearUserAuthCookies(set);
          return handleError(error, set);
        }
      })
      .patch("/onboarding", async ({ request, set, body }) => {
        try {
          const user = await requireUser(request);
          const updated = await completeOnboarding(String(user._id), {
            name: body.name,
            phone: body.phone,
            city: body.city,
            userType: body.userType,
            language: body.language,
            avatarUrl: body.avatarUrl,
          });
          return { data: updated };
        } catch (error) {
          return handleError(error, set);
        }
      }, {
        body: t.Object(
          {
            name: t.String({ minLength: 2, maxLength: 120 }),
            phone: t.Optional(t.String({ minLength: 8, maxLength: 20 })),
            city: t.String({ minLength: 2, maxLength: 64 }),
            userType: t.Union(USER_TYPES.map((v) => t.Literal(v))),
            language: t.Union(USER_LANGUAGES.map((v) => t.Literal(v))),
            avatarUrl: t.Optional(t.String({ maxLength: 500 })),
          },
          strict,
        ),
      })
      .patch("/profile", async ({ request, set, body }) => {
        try {
          const user = await requireUser(request);
          const updated = await updateUserProfile(String(user._id), body);
          return { data: updated };
        } catch (error) {
          return handleError(error, set);
        }
      }, {
        body: t.Object(
          {
            name: t.Optional(t.String({ minLength: 2, maxLength: 120 })),
            phone: t.Optional(t.String({ minLength: 8, maxLength: 20 })),
            city: t.Optional(t.String({ maxLength: 64 })),
            language: t.Optional(t.Union(USER_LANGUAGES.map((v) => t.Literal(v)))),
            avatarUrl: t.Optional(t.String({ maxLength: 500 })),
          },
          strict,
        ),
      }),
  )
  .post("/api/v1/support/contact", async ({ request, set, server, body }) => {
    try {
      const ip = clientIp(server, request);
      const rate = consumeRateLimit(`support:${ip}`, 3, 60 * 60 * 1000);
      if (!rate.allowed) {
        set.status = 429;
        return errorBody("RATE_LIMITED", "Too many requests");
      }
      let userId: string | undefined;
      let name: string | undefined;
      let phone: string | undefined;
      let telegramId: number | undefined;
      try {
        const user = await requireUser(request);
        userId = String(user._id);
        name = user.name;
        phone = user.phone ?? undefined;
        telegramId = typeof user.telegramId === "number" ? user.telegramId : undefined;
        const userRate = consumeRateLimit(`support:user:${userId}`, 3, 60 * 60 * 1000);
        if (!userRate.allowed) {
          set.status = 429;
          return errorBody("RATE_LIMITED", "Too many requests");
        }
      } catch {
        // anonymous support allowed for conflict flow
      }
      const created = await createSupportMessage({
        userId,
        telegramId: body.telegramId ?? telegramId,
        phone: body.phone ?? phone,
        name: body.name ?? name,
        reason: body.reason,
        message: body.message,
        ip,
      });
      return { data: created };
    } catch (error) {
      return handleError(error, set);
    }
  }, {
    body: t.Object(
      {
        reason: t.String({ minLength: 3, maxLength: 120 }),
        message: t.String({ minLength: 5, maxLength: 1000 }),
        name: t.Optional(t.String({ maxLength: 120 })),
        phone: t.Optional(t.String({ maxLength: 20 })),
        telegramId: t.Optional(t.Numeric()),
      },
      strict,
    ),
  })
  .group("/api/v1/favorites", (app) =>
    app
      .get("/", async ({ request, set }) => {
        try {
          const user = await requireUser(request);
          const ids = await listFavoriteIds(String(user._id));
          return { data: ids };
        } catch (error) {
          return handleError(error, set);
        }
      })
      .post("/:listingId", async ({ request, set, params }) => {
        try {
          const user = await requireUser(request);
          const result = await toggleFavorite(String(user._id), params.listingId);
          return { data: result };
        } catch (error) {
          return handleError(error, set);
        }
      })
      .delete("/:listingId", async ({ request, set, params }) => {
        try {
          const user = await requireUser(request);
          const result = await toggleFavorite(String(user._id), params.listingId);
          // ensure unfavorited
          if (result.favorited) {
            await toggleFavorite(String(user._id), params.listingId);
          }
          return { data: { favorited: false } };
        } catch (error) {
          return handleError(error, set);
        }
      }),
  );
