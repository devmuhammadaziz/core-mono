import { isR2Configured } from "../storage/r2-client";
import { startStatsFlusher } from "../storage/r2-stats";
import { cleanupOrphanMedia } from "./media.upload.service";

let started = false;

/**
 * Background media jobs. R2 health probes are console-only (POST /admin/storage/probe)
 * to avoid burning Class A/B ops every minute on the free tier.
 */
export function startMediaJobs(): void {
  if (started) return;
  started = true;
  startStatsFlusher();

  const orphans = async () => {
    if (!isR2Configured()) return;
    const removed = await cleanupOrphanMedia();
    if (removed > 0) {
      console.log(`[api-main] cleaned ${removed} orphan media`);
    }
  };

  // Orphan cleanup only — no automatic R2 put/get/delete probes.
  const orphanTimer = setInterval(() => {
    void orphans().catch(() => undefined);
  }, 30 * 60_000);

  if (typeof orphanTimer === "object" && "unref" in orphanTimer) orphanTimer.unref();
}
