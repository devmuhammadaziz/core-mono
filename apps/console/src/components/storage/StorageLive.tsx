"use client";

import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { TickCircle, Warning2 } from "iconsax-react";
import { HealthDot, type HealthState } from "@/components/console/HealthDot";
import { KpiCard } from "@/components/console/KpiCard";
import { Panel } from "@/components/console/Panel";
import { LineSeriesChart } from "@/components/console/charts/lazy";
import { Button } from "@/components/ui/Button";
import { Dialog, DialogContent } from "@/components/ui/Dialog";
import { Input } from "@/components/ui/Input";
import { bffJson } from "@/lib/bff-client";
import { formatDateTime } from "@/lib/format";

type Overview = {
  status: "operational" | "degraded" | "down" | "not_configured";
  configured: boolean;
  lastProbe: {
    at: string;
    ok: boolean;
    putMs: number;
    getMs: number;
    deleteMs: number;
    publicMs: number | null;
    error: string | null;
  } | null;
  today: {
    classA: number;
    classB: number;
    puts: number;
    photos: number;
    errors: number;
    bytesUploaded: number;
    latencyP50Ms: number;
    latencyP95Ms: number;
    source: string;
  };
  month: { classA: number; classB: number; bytesUploaded: number; errors: number; source: string };
  objects: { photos: number; variants: number; source: string };
  freeTier: { storageBytes: number; classAPerMonth: number; classBPerMonth: number };
  cloudflare: {
    available: boolean;
    reason?: string;
    classA?: number;
    classB?: number;
    storageBytes?: number;
    objectCount?: number;
    source: string;
  };
};

function pct(used: number, limit: number): number {
  if (limit <= 0) return 0;
  return Math.min(100, Math.round((used / limit) * 100));
}

function toHealthState(status: Overview["status"]): HealthState {
  if (status === "operational") return "operational";
  if (status === "degraded") return "degraded";
  if (status === "not_configured") return "unknown";
  return "down";
}

export function StorageLive({ initial }: { initial: Overview | null }) {
  const [diagnoseQuery, setDiagnoseQuery] = useState("");
  const [diagnoseResult, setDiagnoseResult] = useState("");
  const [cleanupOpen, setCleanupOpen] = useState(false);
  const [busy, setBusy] = useState(false);

  const overviewQuery = useQuery({
    queryKey: ["storage-overview"],
    queryFn: async () => {
      const res = await bffJson<{ data: Overview }>("storage/overview");
      return res.data;
    },
    initialData: initial ?? undefined,
    refetchInterval: 20_000,
  });

  const seriesQuery = useQuery({
    queryKey: ["storage-series"],
    queryFn: async () => {
      const res = await bffJson<{
        data: Array<{ day: string; classA: number; classB: number; errors: number }>;
      }>("storage/stats-series?days=7");
      return res.data;
    },
    refetchInterval: 60_000,
  });

  const failuresQuery = useQuery({
    queryKey: ["storage-failures"],
    queryFn: async () => {
      const res = await bffJson<{ data: Array<{ at: string; op: string; key?: string; error: string }> }>(
        "storage/failures",
      );
      return res.data;
    },
    refetchInterval: 20_000,
  });

  const reportsQuery = useQuery({
    queryKey: ["storage-reports"],
    queryFn: async () => {
      const res = await bffJson<{
        data: Array<{
          id: string;
          mediaId: string;
          listingId: string | null;
          count: number;
          lastSeenAt: string;
        }>;
      }>("storage/reports");
      return res.data;
    },
    refetchInterval: 30_000,
  });

  const data = overviewQuery.data;
  const status = data?.status ?? "not_configured";

  async function runProbe() {
    setBusy(true);
    try {
      await bffJson("storage/probe", { method: "POST", body: "{}" });
      await overviewQuery.refetch();
    } finally {
      setBusy(false);
    }
  }

  async function runCleanup() {
    setBusy(true);
    try {
      await bffJson("storage/cleanup", { method: "POST", body: "{}" });
      setCleanupOpen(false);
      await overviewQuery.refetch();
    } finally {
      setBusy(false);
    }
  }

  async function runDiagnose(query = diagnoseQuery) {
    setBusy(true);
    try {
      const res = await bffJson<{ data: { verdict: string } }>("storage/diagnose", {
        method: "POST",
        body: JSON.stringify({ query }),
      });
      setDiagnoseResult(res.data.verdict);
    } catch (error) {
      setDiagnoseResult(error instanceof Error ? error.message : "Diagnose failed");
    } finally {
      setBusy(false);
    }
  }

  const chartRows = (seriesQuery.data ?? []).map((row) => ({
    t: row.day,
    reads: row.classB,
    writes: row.classA,
  }));

  return (
    <div className="flex flex-col gap-6">
      <section className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-border bg-surface px-5 py-4">
        <div>
          <HealthDot
            state={toHealthState(status)}
            label={status === "not_configured" ? "Not configured" : undefined}
          />
          <p className="mt-2 text-sm text-muted">
            {data?.lastProbe
              ? `Last probe ${formatDateTime(data.lastProbe.at)} · put ${data.lastProbe.putMs}ms · get ${data.lastProbe.getMs}ms${
                  data.lastProbe.error ? ` · ${data.lastProbe.error}` : ""
                }`
              : "No probe results yet"}
          </p>
        </div>
        <div className="flex gap-2">
          <Button size="sm" variant="secondary" loading={busy} onClick={() => void runProbe()}>
            Run probe now
          </Button>
          <Button size="sm" variant="secondary" onClick={() => setCleanupOpen(true)}>
            Clean orphans
          </Button>
        </div>
      </section>

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <KpiCard label="Photos uploaded today" value={String(data?.today.photos ?? 0)} />
        <KpiCard label="R2 files written today" value={String(data?.today.puts ?? 0)} />
        <KpiCard label="Class A ops today" value={String(data?.today.classA ?? 0)} />
        <KpiCard label="Class B ops today" value={String(data?.today.classB ?? 0)} />
        <KpiCard label="Errors today" value={String(data?.today.errors ?? 0)} />
        <KpiCard label="p95 latency" value={`${data?.today.latencyP95Ms ?? 0} ms`} />
        <KpiCard label="Photos in library" value={String(data?.objects.photos ?? 0)} />
        <KpiCard label="R2 objects (×3 variants)" value={String(data?.objects.variants ?? 0)} />
      </div>
      <p className="text-xs text-muted">
        One photo upload writes 3 R2 files (thumb 320 / card 640 / full 1600). Photos KPI counts
        images; R2 files / Class A count storage operations. Cloudflare analytics only if token is set.
      </p>

      <Panel title="Free-tier usage (month · API counters)">
        <div className="grid gap-4 md:grid-cols-3">
          <Gauge
            label="Class A writes"
            value={pct(data?.month.classA ?? 0, data?.freeTier.classAPerMonth ?? 1)}
            detail={`${data?.month.classA ?? 0} / ${data?.freeTier.classAPerMonth ?? 0}`}
          />
          <Gauge
            label="Class B reads"
            value={pct(data?.month.classB ?? 0, data?.freeTier.classBPerMonth ?? 1)}
            detail={`${data?.month.classB ?? 0} / ${data?.freeTier.classBPerMonth ?? 0}`}
          />
          <Gauge
            label="Upload bytes"
            value={pct(data?.month.bytesUploaded ?? 0, data?.freeTier.storageBytes ?? 1)}
            detail={`${((data?.month.bytesUploaded ?? 0) / 1024 ** 3).toFixed(2)} / 10 GB`}
          />
        </div>
      </Panel>

      <Panel title="Operations (7 days · API counters)">
        <div className="h-[280px]">
          <LineSeriesChart
            rows={chartRows}
            lines={[
              { key: "reads", name: "Reads", color: "var(--primary)" },
              { key: "writes", name: "Writes", color: "#38BDF8" },
            ]}
          />
        </div>
      </Panel>

      <div className="grid gap-4 lg:grid-cols-2">
        <Panel title="Diagnose">
          <div className="flex flex-col gap-3">
            <Input
              label="Listing id, media id, or image URL"
              value={diagnoseQuery}
              onChange={(event) => setDiagnoseQuery(event.target.value)}
            />
            <Button size="sm" loading={busy} onClick={() => void runDiagnose()}>
              Diagnose
            </Button>
            {diagnoseResult ? (
              <p className="rounded-[12px] bg-canvas px-3 py-2 text-sm text-ink">{diagnoseResult}</p>
            ) : null}
          </div>
        </Panel>
        <Panel title="Cloudflare analytics">
          {data?.cloudflare.available ? (
            <ul className="space-y-1 text-sm text-ink">
              <li>Class A (24h): {data.cloudflare.classA ?? 0}</li>
              <li>Class B (24h): {data.cloudflare.classB ?? 0}</li>
              <li>Objects: {data.cloudflare.objectCount ?? 0}</li>
            </ul>
          ) : (
            <p className="text-sm text-muted">
              Cloudflare analytics unavailable
              {data?.cloudflare.reason ? ` — ${data.cloudflare.reason}` : ""}
            </p>
          )}
        </Panel>
      </div>

      <Panel title="Recent failures">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[640px] text-left text-sm">
            <thead className="text-xs uppercase text-muted">
              <tr>
                <th className="px-2 py-2">Time</th>
                <th className="px-2 py-2">Op</th>
                <th className="px-2 py-2">Key</th>
                <th className="px-2 py-2">Error</th>
              </tr>
            </thead>
            <tbody>
              {(failuresQuery.data ?? []).map((row, index) => (
                <tr key={`${row.at}-${index}`} className="border-t border-border/60">
                  <td className="whitespace-nowrap px-2 py-2">{formatDateTime(row.at)}</td>
                  <td className="px-2 py-2">{row.op}</td>
                  <td className="max-w-[180px] truncate px-2 py-2 text-muted">{row.key ?? "—"}</td>
                  <td className="px-2 py-2 text-danger">{row.error}</td>
                </tr>
              ))}
              {(failuresQuery.data ?? []).length === 0 ? (
                <tr>
                  <td colSpan={4} className="px-2 py-6 text-muted">
                    No recent failures
                  </td>
                </tr>
              ) : null}
            </tbody>
          </table>
        </div>
      </Panel>

      <Panel title="Broken-image reports">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[640px] text-left text-sm">
            <thead className="text-xs uppercase text-muted">
              <tr>
                <th className="px-2 py-2">Media</th>
                <th className="px-2 py-2">Listing</th>
                <th className="px-2 py-2">Count</th>
                <th className="px-2 py-2">Last seen</th>
                <th className="px-2 py-2">Actions</th>
              </tr>
            </thead>
            <tbody>
              {(reportsQuery.data ?? []).map((row) => (
                <tr key={row.id} className="border-t border-border/60">
                  <td className="px-2 py-2 font-mono text-xs">{row.mediaId}</td>
                  <td className="px-2 py-2">{row.listingId ?? "—"}</td>
                  <td className="px-2 py-2 tabular-nums">{row.count}</td>
                  <td className="whitespace-nowrap px-2 py-2">{formatDateTime(row.lastSeenAt)}</td>
                  <td className="px-2 py-2">
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => {
                        setDiagnoseQuery(row.mediaId);
                        void runDiagnose(row.mediaId);
                      }}
                    >
                      Re-check
                    </Button>
                  </td>
                </tr>
              ))}
              {(reportsQuery.data ?? []).length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-2 py-6 text-muted">
                    No reports yet
                  </td>
                </tr>
              ) : null}
            </tbody>
          </table>
        </div>
      </Panel>

      <Dialog open={cleanupOpen} onOpenChange={setCleanupOpen}>
        <DialogContent title="Clean orphan media?" description="Removes pending media older than 2 hours from R2 and MongoDB.">
          <div className="flex justify-end gap-2">
            <Button variant="secondary" onClick={() => setCleanupOpen(false)}>
              Cancel
            </Button>
            <Button variant="danger" loading={busy} onClick={() => void runCleanup()}>
              Clean now
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}

function Gauge({ label, value, detail }: { label: string; value: number; detail: string }) {
  return (
    <div className="rounded-[12px] bg-canvas p-4">
      <div className="mb-2 flex items-center justify-between gap-2">
        <p className="text-sm font-medium text-ink">{label}</p>
        {value < 80 ? (
          <TickCircle size={18} color="currentColor" className="text-success" variant="Bold" />
        ) : (
          <Warning2 size={18} color="currentColor" className="text-danger" variant="Bold" />
        )}
      </div>
      <div className="h-2 overflow-hidden rounded-full bg-border/60">
        <div className="h-full rounded-full bg-primary" style={{ width: `${value}%` }} />
      </div>
      <p className="mt-2 text-xs tabular-nums text-muted">{detail}</p>
    </div>
  );
}
