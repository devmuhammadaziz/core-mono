import { describe, expect, test } from "bun:test";
import { clampClaimMax, retryDelayMs, shouldRetry } from "./jobs.policy";

describe("job lease policy", () => {
  test("claim size stays between 1 and 5", () => {
    expect(clampClaimMax(undefined)).toBe(1);
    expect(clampClaimMax(0)).toBe(1);
    expect(clampClaimMax(3.9)).toBe(3);
    expect(clampClaimMax(9)).toBe(5);
  });

  test("retry stops at max attempts or when the worker declines", () => {
    expect(shouldRetry(true, 4, 5)).toBe(true);
    expect(shouldRetry(true, 5, 5)).toBe(false);
    expect(shouldRetry(false, 1, 5)).toBe(false);
  });

  test("backoff doubles from 30s and caps at 15 minutes", () => {
    expect(retryDelayMs(1)).toBe(30_000);
    expect(retryDelayMs(2)).toBe(60_000);
    expect(retryDelayMs(20)).toBe(15 * 60_000);
  });
});
