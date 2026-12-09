import type { Metadata } from "next";
import { Suspense } from "react";
import Link from "next/link";
import type { AdminListingCounts, AdminListingPage, BotListingStatus, CityId } from "@core/shared-types";
import { ConsoleRequestError, rethrowIfRedirect } from "@/lib/api-error";
import { adminJson } from "@/lib/admin-fetch";
import { formatNumber } from "@/lib/format";
import { LISTING_STATUSES, LISTING_STATUS_LABEL, isCityId } from "@/lib/labels";
import { ExportLink } from "@/components/console/ExportLink";
import { filterPillClass } from "@/components/console/FilterPill";
import { LoadError } from "@/components/console/LoadError";
import { PageHeader } from "@/components/console/PageHeader";
import { QuerySearch } from "@/components/console/QuerySearch";
import { ListingFilters } from "@/components/listings/ListingFilters";
import { ListingsBrowser } from "@/components/listings/ListingsBrowser";
import { Skeleton } from "@/components/ui/Skeleton";

export const metadata: Metadata = { title: "Listings" };

type PageProps = { searchParams: Promise<{ q?: string; status?: string; city?: string; district?: string }> };

function isStatus(value: string | undefined): value is BotListingStatus {
  return LISTING_STATUSES.some((status) => status === value);
}

function isDistrict(value: string | undefined): value is string {
  return typeof value === "string" && /^[a-z0-9_]{1,32}$/.test(value);
}

function readPage(value: unknown): AdminListingPage | null {
  if (!value || typeof value !== "object" || !("data" in value) || !("counts" in value)) return null;
  const record = value as AdminListingPage;
  if (!Array.isArray(record.data) || !record.counts) return null;
  return record;
}

function hrefFor(status: BotListingStatus | undefined, query: string, city?: string, district?: string): string {
  const params = new URLSearchParams();
  if (status) params.set("status", status);
  if (query) params.set("q", query);
  if (city) params.set("city", city);
  if (district) params.set("district", district);
  const qs = params.toString();
  return qs ? `/listings?${qs}` : "/listings";
}

function exportHref(query: string, status?: string, city?: string, district?: string): string {
  const params = new URLSearchParams();
  if (query) params.set("q", query);
  if (status) params.set("status", status);
  if (city) params.set("city", city);
  if (district) params.set("district", district);
  const qs = params.toString();
  return qs ? `/api/bff/listings/export.csv?${qs}` : "/api/bff/listings/export.csv";
}

export default async function ListingsPage({ searchParams }: PageProps) {
  const params = await searchParams;
  const query = params.q?.trim() ?? "";
  const status = isStatus(params.status) ? params.status : undefined;
  const city: CityId | undefined = isCityId(params.city) ? params.city : undefined;
  const district = isDistrict(params.district) ? params.district : undefined;
  const search = new URLSearchParams({ limit: "20" });
  if (query) search.set("q", query);
  if (status) search.set("status", status);
  if (city) search.set("city", city);
  if (district) search.set("district", district);

  let page: AdminListingPage | null = null;
  let message: string | null = null;
  try {
    page = readPage(await adminJson<unknown>(`listings?${search.toString()}`));
    if (!page) message = "The listings response was not usable.";
  } catch (error) {
    rethrowIfRedirect(error);
    message = error instanceof ConsoleRequestError ? error.message : "Could not load listings.";
  }

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Listings"
        description="Moderation queue and live inventory."
        actions={<ExportLink href={exportHref(query, status, city, district)} />}
      />
      {page ? <CountRow counts={page.counts} active={status} query={query} city={city} district={district} /> : null}
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <Suspense fallback={<Skeleton className="h-12 max-w-md" />}>
          <QuerySearch initial={query} label="Search listings" placeholder="Code or address" />
        </Suspense>
        <Suspense fallback={<Skeleton className="h-10 w-64" />}>
          <ListingFilters city={city} district={district} />
        </Suspense>
      </div>
      {message ? <LoadError message={message} /> : null}
      {page ? (
        <ListingsBrowser
          key={`${query}:${status ?? "all"}:${city ?? ""}:${district ?? ""}:${page.data[0]?.id ?? "empty"}`}
          initial={page}
          query={query}
          status={status}
          city={city}
          district={district}
        />
      ) : null}
    </div>
  );
}

function CountRow({
  counts,
  active,
  query,
  city,
  district,
}: {
  counts: AdminListingCounts;
  active?: BotListingStatus;
  query: string;
  city?: string;
  district?: string;
}) {
  return (
    <div className="flex gap-2 overflow-x-auto pb-1">
      <Link href={hrefFor(undefined, query, city, district)} className={filterPillClass(!active)}>
        All
      </Link>
      {LISTING_STATUSES.map((item) => (
        <Link key={item} href={hrefFor(item, query, city, district)} className={filterPillClass(active === item)}>
          {LISTING_STATUS_LABEL[item]} · {formatNumber(counts[item])}
        </Link>
      ))}
    </div>
  );
}
