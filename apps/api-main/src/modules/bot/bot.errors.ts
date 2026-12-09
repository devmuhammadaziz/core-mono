import { status } from "elysia";
import { ApiError, errorBody } from "../../lib/api-error";

export function handleRouteError(error: unknown) {
  if (error instanceof ApiError) {
    return status(error.status, errorBody(error.code, error.message));
  }
  console.error(error);
  return status(500, errorBody("INTERNAL_ERROR", "Unexpected server error"));
}
