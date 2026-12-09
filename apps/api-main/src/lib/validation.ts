import { Elysia } from "elysia";
import { errorBody } from "./api-error";

export const validationPlugin = new Elysia({ name: "validation-error" }).onError(
  { as: "scoped" },
  ({ code, set }) => {
    if (code === "VALIDATION" || code === "PARSE") {
      set.status = 422;
      return errorBody("VALIDATION_ERROR", "Request validation failed");
    }
  },
);
