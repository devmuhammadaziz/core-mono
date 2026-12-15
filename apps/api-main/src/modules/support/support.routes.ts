import { Elysia, t } from "elysia";
import { ApiError, errorBody } from "../../lib/api-error";
import { assertAdmin, requireAdminPlugin } from "../../plugins/require-admin";
import {
  listSupportMessages,
  replySupportMessage,
  resolveSupportMessage,
} from "../user-auth/user-auth.service";

const strict = { additionalProperties: false } as const;

export const adminSupportRoutes = new Elysia({ name: "admin-support" })
  .use(requireAdminPlugin())
  .get("/api/v1/admin/support-messages", async ({ admin, adminAuthFailure, set, query }) => {
    try {
      if (adminAuthFailure) {
        set.status = adminAuthFailure.status;
        return adminAuthFailure.body;
      }
      assertAdmin(admin);
      const status = query.status === "open" || query.status === "resolved" ? query.status : undefined;
      const data = await listSupportMessages(status);
      return { data };
    } catch (error) {
      if (error instanceof ApiError) {
        set.status = error.status;
        return errorBody(error.code, error.message);
      }
      set.status = 500;
      return errorBody("INTERNAL", "Something went wrong");
    }
  })
  .post(
    "/api/v1/admin/support-messages/:id/resolve",
    async ({ admin, adminAuthFailure, set, params }) => {
      try {
        if (adminAuthFailure) {
          set.status = adminAuthFailure.status;
          return adminAuthFailure.body;
        }
        const principal = assertAdmin(admin);
        const data = await resolveSupportMessage(params.id, principal.id);
        return { data };
      } catch (error) {
        if (error instanceof ApiError) {
          set.status = error.status;
          return errorBody(error.code, error.message);
        }
        set.status = 500;
        return errorBody("INTERNAL", "Something went wrong");
      }
    },
    {
      params: t.Object({ id: t.String() }, strict),
    },
  )
  .post(
    "/api/v1/admin/support-messages/:id/reply",
    async ({ admin, adminAuthFailure, set, params, body }) => {
      try {
        if (adminAuthFailure) {
          set.status = adminAuthFailure.status;
          return adminAuthFailure.body;
        }
        const principal = assertAdmin(admin);
        const data = await replySupportMessage(params.id, principal.id, body.message);
        return { data };
      } catch (error) {
        if (error instanceof ApiError) {
          set.status = error.status;
          return errorBody(error.code, error.message);
        }
        set.status = 500;
        return errorBody("INTERNAL", "Something went wrong");
      }
    },
    {
      params: t.Object({ id: t.String() }, strict),
      body: t.Object({ message: t.String({ minLength: 1, maxLength: 2000 }) }, strict),
    },
  );
