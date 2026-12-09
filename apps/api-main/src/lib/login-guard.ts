export const LOGIN_IP_LIMIT = 10;
export const LOGIN_WINDOW_MS = 60_000;
export const LOCKOUT_AFTER = 5;
export const LOCKOUT_MS = 15 * 60 * 1000;

const attempts = new Map<string, number[]>();

export function consumeLoginAttempt(
  ip: string,
  now = Date.now(),
): { allowed: boolean; retryAfterSeconds: number } {
  const key = ip.trim().slice(0, 64) || "unknown";
  const windowStart = now - LOGIN_WINDOW_MS;
  const recent = (attempts.get(key) ?? []).filter((stamp) => stamp > windowStart);

  if (recent.length >= LOGIN_IP_LIMIT) {
    attempts.set(key, recent);
    const oldest = recent[0] ?? now;
    const retryAfterSeconds = Math.max(1, Math.ceil((oldest + LOGIN_WINDOW_MS - now) / 1000));
    return { allowed: false, retryAfterSeconds };
  }

  recent.push(now);
  attempts.set(key, recent);

  if (attempts.size > 10_000) {
    const oldestKey = attempts.keys().next().value;
    if (oldestKey) {
      attempts.delete(oldestKey);
    }
  }

  return { allowed: true, retryAfterSeconds: 0 };
}

export function clearLoginAttempts(): void {
  attempts.clear();
}

export function isAccountLocked(lockedUntil: Date | null | undefined, now = Date.now()): boolean {
  return lockedUntil instanceof Date && lockedUntil.getTime() > now;
}

export function nextLockState(
  failedCount: number,
  now = Date.now(),
): { failedLogins: number; lockedUntil: Date | null } {
  const failedLogins = Math.max(0, failedCount) + 1;
  if (failedLogins >= LOCKOUT_AFTER) {
    return { failedLogins, lockedUntil: new Date(now + LOCKOUT_MS) };
  }
  return { failedLogins, lockedUntil: null };
}
