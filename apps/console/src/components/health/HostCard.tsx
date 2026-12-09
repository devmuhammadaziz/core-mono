import { Panel } from "@/components/console/Panel";
import { formatBytes, formatDuration, formatNumber } from "@/lib/format";
import type { HostView } from "@/lib/health-view";

function Fact({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <p className="text-xs text-muted">{label}</p>
      <p className="mt-1 text-sm font-semibold tabular-nums text-ink">{value}</p>
    </div>
  );
}

export function HostCard({ host }: { host: HostView | null }) {
  if (!host) {
    return (
      <Panel title="Host">
        <p className="text-sm text-muted">Host stats appear after the API records a sample.</p>
      </Panel>
    );
  }
  const memoryUsed = Math.max(0, host.memoryTotalBytes - host.memoryFreeBytes);
  const diskUsed = host.diskTotalBytes !== null && host.diskFreeBytes !== null ? Math.max(0, host.diskTotalBytes - host.diskFreeBytes) : null;
  return (
    <Panel title="Host" description={`${formatNumber(host.cpuCount)} CPUs · process up ${formatDuration(host.processUptimeSeconds)}`}>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <Fact label="Load 1 / 5 / 15" value={host.loadavg.map((value) => value.toFixed(2)).join(" · ")} />
        <Fact label="Memory used" value={`${formatBytes(memoryUsed)} / ${formatBytes(host.memoryTotalBytes)}`} />
        <Fact label="Disk used" value={diskUsed === null ? "—" : `${formatBytes(diskUsed)} / ${formatBytes(host.diskTotalBytes)}`} />
        <Fact label="OS uptime" value={formatDuration(host.osUptimeSeconds)} />
        <Fact label="Memory free" value={formatBytes(host.memoryFreeBytes)} />
        <Fact label="Disk free" value={formatBytes(host.diskFreeBytes)} />
      </div>
    </Panel>
  );
}
