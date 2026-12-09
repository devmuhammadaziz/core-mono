export const PASSWORD_MIN_LENGTH = 10;
export const PASSWORD_MAX_LENGTH = 128;

const DENYLIST = new Set([
  "demo1234",
  "password",
  "password123",
  "password1234",
  "12345678",
  "1234567890",
  "qwerty123",
  "admin12345",
  "letmein123",
  "welcome123",
  "changeme123",
  "jayla12345",
]);

export type PasswordPolicyCode =
  | "PASSWORD_TOO_SHORT"
  | "PASSWORD_TOO_LONG"
  | "PASSWORD_WEAK"
  | "PASSWORD_COMMON"
  | "PASSWORD_CONTAINS_USERNAME"
  | "PASSWORD_SAME_AS_CURRENT";

export type PasswordPolicyResult = { ok: true } | { ok: false; code: PasswordPolicyCode };

export function passwordPolicyMessage(code: PasswordPolicyCode): string {
  switch (code) {
    case "PASSWORD_TOO_SHORT":
      return "Password must be at least 10 characters";
    case "PASSWORD_TOO_LONG":
      return "Password must be at most 128 characters";
    case "PASSWORD_WEAK":
      return "Password must include a letter and a number";
    case "PASSWORD_COMMON":
      return "Password is too common";
    case "PASSWORD_CONTAINS_USERNAME":
      return "Password must not contain your username";
    case "PASSWORD_SAME_AS_CURRENT":
      return "New password must differ from the current password";
  }
}

export function checkPasswordPolicy(
  password: string,
  username?: string,
  options?: { currentPassword?: string }
): PasswordPolicyResult {
  const normalized = password.normalize("NFKC");
  if (normalized.length < PASSWORD_MIN_LENGTH) {
    return { ok: false, code: "PASSWORD_TOO_SHORT" };
  }
  if (normalized.length > PASSWORD_MAX_LENGTH) {
    return { ok: false, code: "PASSWORD_TOO_LONG" };
  }
  if (!/[A-Za-z]/.test(normalized) || !/\d/.test(normalized)) {
    return { ok: false, code: "PASSWORD_WEAK" };
  }
  if (DENYLIST.has(normalized.toLowerCase())) {
    return { ok: false, code: "PASSWORD_COMMON" };
  }
  const user = username?.trim().toLowerCase() ?? "";
  if (user.length >= 3 && normalized.toLowerCase().includes(user)) {
    return { ok: false, code: "PASSWORD_CONTAINS_USERNAME" };
  }
  if (options?.currentPassword && normalized === options.currentPassword) {
    return { ok: false, code: "PASSWORD_SAME_AS_CURRENT" };
  }
  return { ok: true };
}
