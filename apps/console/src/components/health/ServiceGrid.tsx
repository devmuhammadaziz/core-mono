import { HealthDot } from "@/components/console/HealthDot";
import { UptimeBar } from "@/components/health/UptimeBar";
import { formatRelative } from "@/lib/format";
import type { ServiceView } from "@/lib/health-view";
import { serviceLabel } from "@/lib/labels";

export function ServiceGrid({ services }: { services: ServiceView[] }) {
  if (services.length === 0) {
    return <p className="text-sm text-muted">No service samples yet. Run a check to collect them.</p>;
  }
  return (
    <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
      {services.map((service) => (
        <article key={service.service} className="rounded-2xl border border-border bg-surface p-5">
          <div className="flex items-start justify-between gap-3">
            <h3 className="font-semibold text-ink">{serviceLabel(service.service)}</h3>
            <HealthDot state={service.status} />
          </div>
          <p className="mt-2 line-clamp-2 min-h-10 text-sm text-muted">{service.detail || "No detail reported."}</p>
          <p className="mt-3 text-xs text-muted">
            {service.latencyMs === null ? "Latency —" : `${service.latencyMs} ms`} · {formatRelative(service.lastChecked)}
          </p>
          <div className="mt-3">
            <p className="mb-1 text-xs font-medium text-muted">90-day uptime</p>
            <UptimeBar days={service.uptime90} />
          </div>
        </article>
      ))}
    </div>
  );
}
