import type { HealthSnapshot } from "./health.types";

let snapshot: HealthSnapshot | null = null;

export function getHealthSnapshot(): HealthSnapshot | null {
  return snapshot;
}

export function setHealthSnapshot(next: HealthSnapshot): void {
  snapshot = next;
}
