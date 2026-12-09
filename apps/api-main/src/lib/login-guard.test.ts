import { describe, expect, test } from "bun:test";
import {
  LOCKOUT_AFTER,
  LOCKOUT_MS,
  LOGIN_IP_LIMIT,
  clearLoginAttempts,
  consumeLoginAttempt,
  isAccountLocked,
  nextLockState,
} from "./login-guard";

describe("login IP limit", () => {
  test("allows 10 attempts per minute and blocks the 11th", () => {
    clearLoginAttempts();
    const now = 1_700_000_000_000;
    for (let attempt = 0; attempt < LOGIN_IP_LIMIT; attempt += 1) {
      expect(consumeLoginAttempt("203.0.113.10", now + attempt).allowed).toBe(true);
    }
    const blocked = consumeLoginAttempt("203.0.113.10", now + LOGIN_IP_LIMIT);
    expect(blocked.allowed).toBe(false);
    expect(blocked.retryAfterSeconds).toBeGreaterThan(0);
    expect(consumeLoginAttempt("203.0.113.11", now).allowed).toBe(true);
  });
});

describe("account lockout", () => {
  test("locks on the 5th failure for 15 minutes", () => {
    const now = 1_700_000_000_000;
    const fourth = nextLockState(LOCKOUT_AFTER - 2, now);
    expect(fourth.lockedUntil).toBeNull();
    expect(fourth.failedLogins).toBe(4);

    const fifth = nextLockState(4, now);
    expect(fifth.failedLogins).toBe(5);
    expect(fifth.lockedUntil?.getTime()).toBe(now + LOCKOUT_MS);
    expect(isAccountLocked(fifth.lockedUntil, now + LOCKOUT_MS - 1)).toBe(true);
    expect(isAccountLocked(fifth.lockedUntil, now + LOCKOUT_MS)).toBe(false);
  });
});
