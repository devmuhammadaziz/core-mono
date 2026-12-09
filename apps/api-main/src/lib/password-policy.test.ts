import { describe, expect, test } from "bun:test";
import { checkPasswordPolicy } from "./password-policy";

describe("checkPasswordPolicy", () => {
  test("accepts a 10 character password with a letter and a number", () => {
    expect(checkPasswordPolicy("abcde12345").ok).toBe(true);
  });

  test("rejects fewer than 10 characters", () => {
    const result = checkPasswordPolicy("abc123456");
    expect(result).toEqual({ ok: false, code: "PASSWORD_TOO_SHORT" });
  });

  test("rejects more than 128 characters", () => {
    const result = checkPasswordPolicy(`a1${"b".repeat(127)}`);
    expect(result).toEqual({ ok: false, code: "PASSWORD_TOO_LONG" });
  });

  test("rejects passwords without a letter or a number", () => {
    expect(checkPasswordPolicy("abcdefghij")).toEqual({ ok: false, code: "PASSWORD_WEAK" });
    expect(checkPasswordPolicy("12345678901")).toEqual({ ok: false, code: "PASSWORD_WEAK" });
  });

  test("rejects common passwords, the username, and the current password", () => {
    expect(checkPasswordPolicy("password123")).toEqual({ ok: false, code: "PASSWORD_COMMON" });
    expect(checkPasswordPolicy("demo1234")).toEqual({ ok: false, code: "PASSWORD_TOO_SHORT" });
    expect(checkPasswordPolicy("adminuser99", "adminuser")).toEqual({
      ok: false,
      code: "PASSWORD_CONTAINS_USERNAME",
    });
    expect(
      checkPasswordPolicy("correct99horse", "owner", { currentPassword: "correct99horse" }),
    ).toEqual({ ok: false, code: "PASSWORD_SAME_AS_CURRENT" });
  });
});
