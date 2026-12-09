import type { Metadata } from "next";
import { Suspense } from "react";
import type { AuditLogPage } from "@core/shared-types";
import { AuditFilters } from "@/components/audit/AuditFilters";
import { AuditTable } from "@/components/audit/AuditTable";
import { ExportLink } from "@/components/console/ExportLink";
import { LoadError } from "@/components/console/LoadError";
import { PageHeader } from "@/components/console/PageHeader";
import { Skeleton } from "@/components/ui/Skeleton";
import { adminJson } from "@/lib/admin-fetch";
import { ConsoleRequestError, rethrowIfRedirect } from "@/lib/api-error";
import { readAuditPage } from "@/lib/readers";

export const metadata: Metadata = { title: "Audit log" };

type Filters = {
  q?: string;
  action?: string;
  actor?: string;
  targetType?: string;
  from?: string;
  to?: string;
};

type PageProps = { searchParams: Promise<Filters> };

function clean(value: string | undefined): string | undefined {
  const trimmed = value?.trim();
  return trimmed ? trimmed.slice(0, 80) : undefined;
}

function search(filters: Filters, extra?: Record<string, string>): string {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries({ ...filters, ...extra })) {
    if (value) params.set(key, value);
  }
  return params.toString();
}

export default async function AuditPage({ searchParams }: PageProps) {
  const raw = await searchParams;
  const filters: Filters = {
    q: clean(raw.q),
    action: clean(raw.action),
    actor: clean(raw.actor),
    targetType: clean(raw.targetType),
    from: clean(raw.from),
    to: clean(raw.to),
  };
  const filter = search(filters);
  let page: AuditLogPage | null = null;
  let message: string | null = null;
  try {
    page = readAuditPage(await adminJson<unknown>(`audit?${search(filters, { limit: "20" })}`));
    if (!page) message = "The audit response was not usable.";
  } catch (error) {
    rethrowIfRedirect(error);
    message = error instanceof ConsoleRequestError ? error.message : "Could not load the audit log.";
  }

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Audit log"
        description="Admin actions with actor, target, and metadata. Click a row to expand the JSON."
        actions={<ExportLink href={`/api/bff/audit/export.csv${filter ? `?${filter}` : ""}`} />}
      />
      <Suspense fallback={<Skeleton className="h-24" />}>
        <AuditFilters initialQuery={filters.q ?? ""} />
      </Suspense>
      {message ? <LoadError message={message} /> : null}
      {page ? <AuditTable key={filter} initial={page} filter={filter} /> : null}
    </div>
  );
}
