import { Elysia, t } from "elysia";
import { requireAdminPlugin } from "../../plugins/require-admin";
import { validationPlugin } from "../../lib/validation";
import { handleRouteError } from "../bot/bot.errors";
import { MediaReportModel } from "../../models/MediaReport";
import { StorageProbeModel } from "../../models/StorageProbe";
import { StorageStatsDailyModel } from "../../models/StorageStatsDaily";
import { MediaModel } from "../../models/Media";
import { R2_FREE_TIER } from "../storage/r2-tier";
import { getRecentFailures, flushStats } from "../storage/r2-stats";
import {
  getStorageStatusFlag,
  healthProbe,
  isR2Configured,
} from "../storage/r2-client";
import { cleanupOrphanMedia, diagnoseMedia, deleteMediaObjects } from "./media.upload.service";
import { fetchCloudflareR2Analytics } from "../storage/cloudflare-analytics";

const strict = { additionalProperties: false } as const;

export const adminStorageRoutes = new Elysia({ prefix: "/api/v1/admin/storage", normalize: false })
  .use(validationPlugin)
  .use(requireAdminPlugin())
  .get("/overview", async () => {
    try {
      await flushStats();
      const day = new Date();
      day.setUTCHours(0, 0, 0, 0);
      const today = await StorageStatsDailyModel.findOne({ day }).lean();
      const monthStart = new Date(Date.UTC(day.getUTCFullYear(), day.getUTCMonth(), 1));
      const monthRows = await StorageStatsDailyModel.find({ day: { $gte: monthStart } }).lean();
      const month = monthRows.reduce(
        (acc, row) => ({
          classA: acc.classA + (row.classA ?? 0),
          classB: acc.classB + (row.classB ?? 0),
          bytesUploaded: acc.bytesUploaded + (row.bytesUploaded ?? 0),
          errors: acc.errors + (row.errorCount ?? 0),
        }),
        { classA: 0, classB: 0, bytesUploaded: 0, errors: 0 },
      );
      const lastProbe = await StorageProbeModel.findOne({}).sort({ at: -1 }).lean();
      const mediaCount = await MediaModel.countDocuments({ status: { $ne: "deleted" } });
      const cf = await fetchCloudflareR2Analytics();

      let status = getStorageStatusFlag();
      if (status === "operational" && lastProbe && !lastProbe.ok) status = "degraded";
      if (status === "operational" && lastProbe && lastProbe.error === "not_configured") {
        status = "not_configured";
      }

      return {
        data: {
          status,
          configured: isR2Configured(),
          lastProbe: lastProbe
            ? {
                at: lastProbe.at,
                ok: lastProbe.ok,
                putMs: lastProbe.putMs,
                getMs: lastProbe.getMs,
                deleteMs: lastProbe.deleteMs,
                publicMs: lastProbe.publicMs ?? null,
                error: lastProbe.error ?? null,
              }
            : null,
          today: {
            classA: today?.classA ?? 0,
            classB: today?.classB ?? 0,
            puts: today?.puts ?? 0,
            photos: today?.photos ?? Math.floor((today?.puts ?? 0) / 3),
            errors: today?.errorCount ?? 0,
            bytesUploaded: today?.bytesUploaded ?? 0,
            latencyP50Ms: today?.latencyP50Ms ?? 0,
            latencyP95Ms: today?.latencyP95Ms ?? 0,
            source: "API counters",
          },
          month: { ...month, source: "API counters" },
          objects: {
            photos: mediaCount,
            variants: mediaCount * 3,
            source: "1 photo = thumb + card + full in R2",
          },
          freeTier: R2_FREE_TIER,
          cloudflare: cf,
        },
      };
    } catch (error) {
      return handleRouteError(error);
    }
  })
  .get("/probes", async () => {
    try {
      const rows = await StorageProbeModel.find({}).sort({ at: -1 }).limit(288).lean();
      return {
        data: rows.map((row) => ({
          at: row.at,
          ok: row.ok,
          putMs: row.putMs,
          getMs: row.getMs,
          deleteMs: row.deleteMs,
          publicMs: row.publicMs ?? null,
          error: row.error ?? null,
        })),
      };
    } catch (error) {
      return handleRouteError(error);
    }
  })
  .get("/failures", async () => {
    try {
      return { data: getRecentFailures(50) };
    } catch (error) {
      return handleRouteError(error);
    }
  })
  .get("/reports", async () => {
    try {
      const rows = await MediaReportModel.find({}).sort({ lastSeenAt: -1 }).limit(100).lean();
      return {
        data: rows.map((row) => ({
          id: String(row._id),
          mediaId: row.mediaId,
          listingId: row.listingId ?? null,
          url: row.url ?? null,
          count: row.count,
          lastSeenAt: row.lastSeenAt,
        })),
      };
    } catch (error) {
      return handleRouteError(error);
    }
  })
  .get("/stats-series", async ({ query }) => {
    try {
      const days = query.days === "30" ? 30 : 7;
      const from = new Date();
      from.setUTCHours(0, 0, 0, 0);
      from.setUTCDate(from.getUTCDate() - (days - 1));
      const rows = await StorageStatsDailyModel.find({ day: { $gte: from } }).sort({ day: 1 }).lean();
      return {
        data: rows.map((row) => ({
          day: row.day,
          classA: row.classA ?? 0,
          classB: row.classB ?? 0,
          errors: row.errorCount ?? 0,
          puts: row.puts ?? 0,
        })),
        source: "API counters",
      };
    } catch (error) {
      return handleRouteError(error);
    }
  })
  .post(
    "/diagnose",
    async ({ body }) => {
      try {
        const result = await diagnoseMedia(body.query);
        return { data: result };
      } catch (error) {
        return handleRouteError(error);
      }
    },
    { body: t.Object({ query: t.String({ minLength: 3, maxLength: 500 }) }, strict) },
  )
  .post("/probe", async () => {
    try {
      const result = await healthProbe();
      await StorageProbeModel.create({
        at: new Date(),
        ok: result.ok,
        putMs: result.putMs,
        getMs: result.getMs,
        deleteMs: result.deleteMs,
        publicMs: result.publicMs,
        error: result.error,
      });
      return { data: result };
    } catch (error) {
      return handleRouteError(error);
    }
  })
  .post("/cleanup", async () => {
    try {
      const removed = await cleanupOrphanMedia();
      return { data: { removed } };
    } catch (error) {
      return handleRouteError(error);
    }
  })
  .post(
    "/reports/:mediaId/delete-media",
    async ({ params }) => {
      try {
        const doc = await MediaModel.findById(params.mediaId);
        if (!doc) return { data: { ok: true } };
        await deleteMediaObjects(doc);
        return { data: { ok: true } };
      } catch (error) {
        return handleRouteError(error);
      }
    },
    { params: t.Object({ mediaId: t.String({ minLength: 8, maxLength: 64 }) }) },
  );
