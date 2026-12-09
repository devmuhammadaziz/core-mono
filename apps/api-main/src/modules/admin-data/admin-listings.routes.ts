import { Elysia, t } from "elysia";
import { csvDownload } from "../../lib/csv";
import { assertAdmin, requireAdminPlugin } from "../../plugins/require-admin";
import { requestMeta } from "../../lib/request-meta";
import { validationPlugin } from "../../lib/validation";
import { handleRouteError } from "../bot/bot.errors";
import {
  approveAdminListing,
  bulkAdminListings,
  exportAdminListings,
  getAdminListing,
  listAdminListings,
  rejectAdminListing,
  revealListingPhone,
  softDeleteAdminListing,
  withdrawAdminListing,
} from "./admin-listings.service";

const strict = { additionalProperties: false } as const;
const idParam = t.Object({ id: t.String({ pattern: "^[a-fA-F0-9]{24}$" }) });

const listQuery = t.Object(
  {
    status: t.Optional(
      t.Union([
        t.Literal("PENDING_REVIEW"),
        t.Literal("PUBLISHING"),
        t.Literal("ACTIVE"),
        t.Literal("REJECTED"),
        t.Literal("WITHDRAWN"),
        t.Literal("EXPIRED"),
      ]),
    ),
    city: t.Optional(t.String({ minLength: 1, maxLength: 32 })),
    district: t.Optional(t.String({ minLength: 1, maxLength: 32 })),
    q: t.Optional(t.String({ maxLength: 80 })),
    cursor: t.Optional(t.String({ maxLength: 80 })),
    limit: t.Optional(t.Numeric({ minimum: 1, maximum: 24 })),
    includeDeleted: t.Optional(t.Union([t.Literal("1"), t.Literal("0")])),
  },
  strict,
);

function filters(query: {
  status?: string;
  city?: string;
  district?: string;
  q?: string;
  includeDeleted?: string;
}) {
  return {
    status: query.status,
    city: query.city,
    district: query.district,
    q: query.q,
    includeDeleted: query.includeDeleted === "1",
  };
}

export const adminListingsRoutes = new Elysia({ prefix: "/api/v1/admin", normalize: false })
  .use(validationPlugin)
  .onBeforeHandle(({ set }) => {
    set.headers["cache-control"] = "no-store";
  })
  .use(requireAdminPlugin())
  .get(
    "/listings/export.csv",
    async ({ query, admin, request, server }) => {
      try {
        const actor = assertAdmin(admin);
        const file = await exportAdminListings(filters(query), actor, requestMeta(request, server));
        return csvDownload("listings.csv", file.csv, file.truncated);
      } catch (error) {
        return handleRouteError(error);
      }
    },
    { query: listQuery },
  )
  .get(
    "/listings",
    async ({ query }) => {
      try {
        const limit = query.limit !== undefined ? Number(query.limit) : 20;
        return await listAdminListings({ ...filters(query), cursor: query.cursor, limit });
      } catch (error) {
        return handleRouteError(error);
      }
    },
    { query: listQuery },
  )
  .post(
    "/listings/bulk",
    async ({ body, admin, request, server }) => {
      try {
        const actor = assertAdmin(admin);
        return {
          data: await bulkAdminListings(body.ids, body.action, body.reason, actor, requestMeta(request, server)),
        };
      } catch (error) {
        return handleRouteError(error);
      }
    },
    {
      body: t.Object(
        {
          ids: t.Array(t.String({ pattern: "^[a-fA-F0-9]{24}$" }), { minItems: 1, maxItems: 20 }),
          action: t.Union([
            t.Literal("approve"),
            t.Literal("reject"),
            t.Literal("withdraw"),
            t.Literal("delete"),
          ]),
          reason: t.Optional(t.String({ minLength: 1, maxLength: 500 })),
        },
        strict,
      ),
    },
  )
  .get(
    "/listings/:id",
    async ({ params }) => {
      try {
        return { data: await getAdminListing(params.id) };
      } catch (error) {
        return handleRouteError(error);
      }
    },
    { params: idParam },
  )
  .post(
    "/listings/:id/approve",
    async ({ params, admin, request, server }) => {
      try {
        const actor = assertAdmin(admin);
        return { data: await approveAdminListing(params.id, actor, requestMeta(request, server)) };
      } catch (error) {
        return handleRouteError(error);
      }
    },
    { params: idParam },
  )
  .post(
    "/listings/:id/reject",
    async ({ params, body, admin, request, server }) => {
      try {
        const actor = assertAdmin(admin);
        return {
          data: await rejectAdminListing(params.id, body.reason, actor, requestMeta(request, server)),
        };
      } catch (error) {
        return handleRouteError(error);
      }
    },
    {
      params: idParam,
      body: t.Object({ reason: t.String({ minLength: 1, maxLength: 500 }) }, strict),
    },
  )
  .post(
    "/listings/:id/withdraw",
    async ({ params, admin, request, server }) => {
      try {
        const actor = assertAdmin(admin);
        return { data: await withdrawAdminListing(params.id, actor, requestMeta(request, server)) };
      } catch (error) {
        return handleRouteError(error);
      }
    },
    { params: idParam },
  )
  .post(
    "/listings/:id/reveal-phone",
    async ({ params, admin, request, server }) => {
      try {
        const actor = assertAdmin(admin);
        const phone = await revealListingPhone(params.id, actor, requestMeta(request, server));
        return { data: { phone } };
      } catch (error) {
        return handleRouteError(error);
      }
    },
    { params: idParam },
  )
  .delete(
    "/listings/:id",
    async ({ params, admin, request, server }) => {
      try {
        const actor = assertAdmin(admin);
        return { data: await softDeleteAdminListing(params.id, actor, requestMeta(request, server)) };
      } catch (error) {
        return handleRouteError(error);
      }
    },
    { params: idParam },
  );
