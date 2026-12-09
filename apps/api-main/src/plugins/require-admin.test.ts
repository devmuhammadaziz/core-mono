import { describe, expect, test } from "bun:test";
import { isPasswordChangeAllowlisted } from "./require-admin";

describe("password change allowlist", () => {
  test("allows session and password routes and blocks the rest of the console", () => {
    expect(isPasswordChangeAllowlisted("POST", "/api/v1/admin/auth/change-password")).toBe(true);
    expect(isPasswordChangeAllowlisted("GET", "/api/v1/admin/auth/me")).toBe(true);
    expect(isPasswordChangeAllowlisted("POST", "/api/v1/admin/auth/sessions/revoke-all")).toBe(true);
    expect(
      isPasswordChangeAllowlisted("POST", "/api/v1/admin/auth/sessions/64b7f3c2a1d4e5f678901234/revoke"),
    ).toBe(true);
    expect(isPasswordChangeAllowlisted("GET", "/api/v1/admin/users")).toBe(false);
    expect(isPasswordChangeAllowlisted("PATCH", "/api/v1/admin/auth/profile")).toBe(false);
  });
});
