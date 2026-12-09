export const JOB_LEASE_MS = 60_000;
export const JOB_CLAIM_MAX = 5;

const WORKER_ID = /^[A-Za-z0-9:_.-]{1,64}$/;

export function isWorkerId(value: string): boolean {
  return WORKER_ID.test(value);
}

export function clampClaimMax(max: number | undefined): number {
  if (max === undefined || !Number.isFinite(max)) {
    return 1;
  }
  return Math.min(JOB_CLAIM_MAX, Math.max(1, Math.floor(max)));
}

export function shouldRetry(retry: boolean, attempts: number, maxAttempts: number): boolean {
  return retry && attempts < maxAttempts;
}

export function retryDelayMs(attempts: number): number {
  const step = Math.max(0, Math.min(8, attempts - 1));
  return Math.min(15 * 60_000, 30_000 * 2 ** step);
}
