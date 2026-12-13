import { Elysia, status, t } from "elysia";
import { requireAdminPlugin } from "../../plugins/require-admin";
import { validationPlugin } from "../../lib/validation";
import { handleRouteError } from "../bot/bot.errors";
import { openListingPhoto, storeListingPhoto } from "./media.service";

const strict = { additionalProperties: false } as const;

export const adminMediaRoutes = new Elysia({ prefix: "/api/v1/admin", normalize: false })
  .use(validationPlugin)
  .use(requireAdminPlugin())
  .get(
    "/media/listings/:id/:n",
    async ({ params }) => {
      try {
        return await openListingPhoto(params.id, Number(params.n));
      } catch (error) {
        return handleRouteError(error);
      }
    },
    {
      params: t.Object({
        id: t.String({ pattern: "^[a-fA-F0-9]{24}$" }),
        n: t.String({ pattern: "^[0-9]{1,2}$" }),
      }),
    },
  );

export const botPhotosRoutes = new Elysia({ name: "bot-listing-photos" })
  .use(validationPlugin)
  .post(
    "/listings/:id/photos",
    async ({ params, body }) => {
      try {
        const data = await storeListingPhoto(params.id, Number(body.index), body.file);
        return status(201, { data });
      } catch (error) {
        return handleRouteError(error);
      }
    },
    {
      params: t.Object({ id: t.String({ pattern: "^[a-fA-F0-9]{24}$" }) }),
      body: t.Object(
        {
          file: t.File({ maxSize: "8m" }),
          index: t.Numeric({ minimum: 0, maximum: 11 }),
        },
        strict,
      ),
    },
  );

/** Public photo bytes for ACTIVE listings; service token can read any non-deleted listing photo. */
export const publicMediaRoutes = new Elysia({ name: "public-listing-media" })
  .use(validationPlugin)
  .get(
    "/api/v1/media/listings/:id/:n",
    async ({ params, request }) => {
      try {
        const {
          assertOwnerListingPhoto,
          assertPublicListingPhoto,
          assertServiceListingPhoto,
        } = await import("./media.public");
        const { verifyServiceToken } = await import("../bot/bot.auth");
        if (verifyServiceToken(request.headers.get("x-service-token"))) {
          await assertServiceListingPhoto(params.id, Number(params.n));
        } else {
          try {
            await assertPublicListingPhoto(params.id, Number(params.n));
          } catch (error) {
            const { readCookie, USER_ACCESS_COOKIE } = await import("../user-auth/user-auth.cookies");
            const { getUserFromAccessToken } = await import("../user-auth/user-auth.service");
            const token = readCookie(request.headers.get("cookie"), USER_ACCESS_COOKIE);
            const user = token ? await getUserFromAccessToken(token) : null;
            if (!user) throw error;
            await assertOwnerListingPhoto(params.id, Number(params.n), String(user._id));
          }
        }
        return await openListingPhoto(params.id, Number(params.n));
      } catch (error) {
        return handleRouteError(error);
      }
    },
    {
      params: t.Object({
        id: t.String({ pattern: "^[a-fA-F0-9]{24}$" }),
        n: t.String({ pattern: "^[0-9]{1,2}$" }),
      }),
    },
  );
