import { Elysia, t } from "elysia";
import { validationPlugin } from "../../lib/validation";
import { handleRouteError } from "../bot/bot.errors";
import { claimJobs, completeJob, failJob } from "./jobs.service";

const strict = { additionalProperties: false } as const;
const workerId = t.String({ minLength: 1, maxLength: 64, pattern: "^[A-Za-z0-9:_.-]{1,64}$" });
const idParam = t.Object({ id: t.String({ pattern: "^[a-fA-F0-9]{24}$" }) });

export const botJobsRoutes = new Elysia({ name: "bot-jobs" })
  .use(validationPlugin)
  .post(
    "/jobs/claim",
    async ({ body }) => {
      try {
        return { data: await claimJobs(body.workerId, body.max) };
      } catch (error) {
        return handleRouteError(error);
      }
    },
    {
      body: t.Object(
        {
          workerId,
          max: t.Optional(t.Integer({ minimum: 1, maximum: 5 })),
        },
        strict,
      ),
    },
  )
  .post(
    "/jobs/:id/complete",
    async ({ params, body }) => {
      try {
        return { data: await completeJob(params.id, body.workerId) };
      } catch (error) {
        return handleRouteError(error);
      }
    },
    { params: idParam, body: t.Object({ workerId }, strict) },
  )
  .post(
    "/jobs/:id/fail",
    async ({ params, body }) => {
      try {
        return { data: await failJob(params.id, body.workerId, body.error, body.retry) };
      } catch (error) {
        return handleRouteError(error);
      }
    },
    {
      params: idParam,
      body: t.Object(
        {
          workerId,
          error: t.String({ minLength: 1, maxLength: 500 }),
          retry: t.Boolean(),
        },
        strict,
      ),
    },
  );
