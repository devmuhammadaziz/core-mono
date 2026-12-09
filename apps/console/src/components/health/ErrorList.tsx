import type { ErrorEventDTO } from "@core/shared-types";
import { Panel } from "@/components/console/Panel";
import { formatDateTime } from "@/lib/format";

export function ErrorList({ errors }: { errors: ErrorEventDTO[] }) {
  return (
    <Panel title="Recent errors" description="Latest API error events. Times are Asia/Almaty.">
      {errors.length === 0 ? (
        <p className="text-sm text-muted">No errors recorded.</p>
      ) : (
        <ul className="flex flex-col">
          {errors.map((error) => (
            <li key={error.id} className="border-b border-border py-3 last:border-b-0">
              <p className="truncate text-sm font-medium text-ink" title={error.message}>{error.message}</p>
              <p className="mt-1 text-xs text-muted">
                {formatDateTime(error.at)}
                {error.method ? ` · ${error.method}` : ""}
                {error.path ? ` ${error.path}` : ""}
                {error.status ? ` · ${error.status}` : ""}
                {error.code ? ` · ${error.code}` : ""}
              </p>
            </li>
          ))}
        </ul>
      )}
    </Panel>
  );
}
