"use client";

import { Refresh2 } from "iconsax-react";
import { HealthDot, type HealthState } from "@/components/console/HealthDot";
import { Button } from "@/components/ui/Button";
import { formatDateTime, formatNumber } from "@/lib/format";
import type { HealthBoard } from "@/lib/health-view";

function bannerState(board: HealthBoard | undefined, failed: boolean): HealthState {
  if (failed) return "down";
  if (!board || board.pending) return "unknown";
  if (board.state === "operational" || board.status === "ok") return "operational";
  if (board.state === "down" || board.status === "down") return "down";
  return "degraded";
}

export function StatusBanner({
  board,
  failed,
  checking,
  onCheck,
}: {
  board?: HealthBoard;
  failed: boolean;
  checking: boolean;
  onCheck: () => void;
}) {
  const state = bannerState(board, failed);
  const label = failed ? "Unreachable" : board?.pending ? "Waiting for the first check" : undefined;
  return (
    <section className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-border bg-surface px-5 py-4">
      <div>
        <HealthDot state={state} label={label} />
        <p className="mt-2 text-sm text-muted">
          {board
            ? `Checked ${formatDateTime(board.checkedAt)} · ${formatNumber(board.openIncidents)} open incidents · ${formatNumber(board.openAlerts)} alerts`
            : "Service status is unavailable."}
        </p>
      </div>
      <Button size="sm" onClick={onCheck} loading={checking}>
        <Refresh2 size={16} color="currentColor" />
        Check now
      </Button>
    </section>
  );
}
