import { Badge } from "@/components/ui/Badge";
import { EmptyState } from "@/components/console/EmptyState";
import { Panel } from "@/components/console/Panel";
import { StatusPill } from "@/components/console/StatusPill";
import { formatDateTime } from "@/lib/format";
import { SEVERITY_LABEL } from "@/lib/labels";
import type { IncidentDTO } from "@core/shared-types";

const TONE = {
  low: "neutral",
  medium: "warning",
  high: "warning",
  critical: "danger",
} as const;

export function IncidentList({ incidents }: { incidents: IncidentDTO[] }) {
  return (
    <Panel title="Incidents" description="Open incidents stay on top. Resolved ones stay for context.">
      {incidents.length === 0 ? (
        <EmptyState title="No incidents" description="Nothing is open, and no recent incident was resolved." />
      ) : (
        <ul className="flex flex-col">
          {incidents.map((incident) => (
            <li key={incident.id} className="border-b border-border py-3 last:border-b-0">
              <div className="flex flex-wrap items-center gap-2">
                <p className="font-medium text-ink">{incident.title}</p>
                <Badge tone={TONE[incident.severity]}>{SEVERITY_LABEL[incident.severity]}</Badge>
                <StatusPill tone={incident.status === "resolved" ? "success" : incident.status === "acknowledged" ? "pending" : "danger"}>
                  {incident.status === "resolved" ? "Resolved" : incident.status === "acknowledged" ? "Acknowledged" : "Open"}
                </StatusPill>
              </div>
              <p className="mt-1 text-sm text-muted">{incident.summary}</p>
              <p className="mt-1 text-xs text-muted">
                {incident.source} · opened {formatDateTime(incident.openedAt)}
                {incident.resolvedAt ? ` · resolved ${formatDateTime(incident.resolvedAt)}` : ""}
              </p>
            </li>
          ))}
        </ul>
      )}
    </Panel>
  );
}
