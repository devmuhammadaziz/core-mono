import { Panel } from "@/components/console/Panel";

export function RankList({ title, rows }: { title: string; rows: { label: string; value: string }[] }) {
  return (
    <Panel title={title}>
      {rows.length === 0 ? (
        <p className="text-sm text-muted">Nothing in this range.</p>
      ) : (
        <ul>
          {rows.slice(0, 8).map((row) => (
            <li key={row.label} className="flex items-center justify-between gap-3 border-b border-border py-2.5 text-sm last:border-b-0">
              <span className="truncate text-ink" title={row.label}>{row.label}</span>
              <span className="shrink-0 tabular-nums text-muted">{row.value}</span>
            </li>
          ))}
        </ul>
      )}
    </Panel>
  );
}
