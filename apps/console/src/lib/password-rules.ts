export const PASSWORD_MIN_LENGTH = 10;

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

export type PasswordRule = {
  id: string;
  label: string;
  ok: boolean;
};

export function usernameOk(username: string): boolean {
  return /^[a-z0-9._-]{3,32}$/.test(username.normalize("NFKC").trim().toLowerCase());
}

export function normalizeUsername(username: string): string {
  return username.normalize("NFKC").trim().toLowerCase();
}

export function passwordRules(password: string, username: string, currentPassword: string): PasswordRule[] {
  const normalized = password.normalize("NFKC");
  const user = normalizeUsername(username);
  return [
    { id: "length", label: "At least 10 characters", ok: normalized.length >= PASSWORD_MIN_LENGTH && normalized.length <= 128 },
    { id: "mix", label: "A letter and a number", ok: /[A-Za-z]/.test(normalized) && /\d/.test(normalized) },
    { id: "common", label: "Not a common password", ok: normalized.length > 0 && !DENYLIST.has(normalized.toLowerCase()) },
    {
      id: "username",
      label: "Does not contain your username",
      ok: user.length < 3 || !normalized.toLowerCase().includes(user),
    },
    {
      id: "different",
      label: "Different from the current password",
      ok: normalized.length > 0 && normalized !== currentPassword,
    },
  ];
}

export function passwordStrength(rules: PasswordRule[]): number {
  const passed = rules.filter((rule) => rule.ok).length;
  return Math.round((passed / rules.length) * 100);
}
