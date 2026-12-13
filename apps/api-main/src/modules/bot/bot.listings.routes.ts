import type { ListingDraft } from "@core/shared-types";
import { Elysia, status, t } from "elysia";
import { handleRouteError } from "./bot.errors";
import {
  claimPublishBodySchema,
  createListingBodySchema,
  listingIdParamSchema,
  photoFileIdsBodySchema,
  publishedBodySchema,
  rejectBodySchema,
  withdrawBodySchema,
} from "./bot.schema";
import {
  bindListingPhotoFileIds,
  claimPublishListing,
  createBotListing,
  getBotListing,
  markListingPublishFailed,
  markListingPublished,
  rejectListing,
  withdrawListing,
} from "./bot.listings.service";

export const botListingsRoutes = new Elysia()
  .post(
    "/listings",
    async ({ body }) => {
      try {
        const data = await createBotListing(
          body.telegramId,
          body.draft as ListingDraft
        );
        return status(201, { data });
      } catch (error) {
        return handleRouteError(error);
      }
    },
    { body: createListingBodySchema }
  )
  .get(
    "/listings/:id",
    async ({ params }) => {
      try {
        const data = await getBotListing(params.id);
        return { data };
      } catch (error) {
        return handleRouteError(error);
      }
    },
    { params: listingIdParamSchema }
  )
  .post(
    "/listings/:id/photo-file-ids",
    async ({ params, body }) => {
      try {
        const data = await bindListingPhotoFileIds(params.id, body.fileIds);
        return { data };
      } catch (error) {
        return handleRouteError(error);
      }
    },
    { params: listingIdParamSchema, body: photoFileIdsBodySchema }
  )
  .post(
    "/listings/:id/claim-publish",
    async ({ params, body }) => {
      try {
        const data = await claimPublishListing(params.id, body.adminTelegramId);
        return { data };
      } catch (error) {
        return handleRouteError(error);
      }
    },
    { params: listingIdParamSchema, body: claimPublishBodySchema }
  )
  .post(
    "/listings/:id/published",
    async ({ params, body }) => {
      try {
        const data = await markListingPublished(
          params.id,
          body.channelMessageIds,
          body.adminTelegramId
        );
        return { data };
      } catch (error) {
        return handleRouteError(error);
      }
    },
    { params: listingIdParamSchema, body: publishedBodySchema }
  )
  .post(
    "/listings/:id/publish-failed",
    async ({ params }) => {
      try {
        const data = await markListingPublishFailed(params.id);
        return { data };
      } catch (error) {
        return handleRouteError(error);
      }
    },
    { params: listingIdParamSchema, body: t.Object({}) }
  )
  .post(
    "/listings/:id/reject",
    async ({ params, body }) => {
      try {
        const data = await rejectListing(
          params.id,
          body.reason,
          body.adminTelegramId
        );
        return { data };
      } catch (error) {
        return handleRouteError(error);
      }
    },
    { params: listingIdParamSchema, body: rejectBodySchema }
  )
  .post(
    "/listings/:id/withdraw",
    async ({ params, body }) => {
      try {
        const data = await withdrawListing(params.id, body.telegramId);
        return { data };
      } catch (error) {
        return handleRouteError(error);
      }
    },
    { params: listingIdParamSchema, body: withdrawBodySchema }
  );
