import { Suspense } from "react";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { ListingCardSkeleton } from "@/components/listings/ListingCardSkeleton";
import { ListingGrid } from "@/components/listings/ListingGrid";
import { SearchResultsClient } from "@/components/search/SearchResultsClient";
import { cityCountRecord, getPopularCities, searchListings } from "@/lib/data-access";
import { parseSearchParams, toQuery } from "@/lib/search-params";

type PageProps = {
  params: Promise<{ locale: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

export const revalidate = 60;

export async function generateMetadata({ params }: PageProps) {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "search" });
  return { title: t("metaTitle"), description: t("metaDescription") };
}

export default async function ListingsPage({ params, searchParams }: PageProps) {
  const { locale } = await params;
  setRequestLocale(locale);
  const raw = await searchParams;
  const filters = parseSearchParams(raw);
  const [page, cities] = await Promise.all([
    searchListings({ ...filters, limit: 12 }),
    getPopularCities(filters.dealType),
  ]);

  return (
    <div className="mx-auto max-w-[1280px] px-4 py-6 md:px-6 xl:px-8">
      <Suspense
        fallback={
          <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {Array.from({ length: 6 }).map((_, i) => (
              <ListingCardSkeleton key={i} />
            ))}
          </div>
        }
      >
        <SearchResultsClient
          key={toQuery(filters) || "all"}
          initialData={page.data}
          initialTotal={page.total}
          initialCityCounts={cityCountRecord(cities)}
          initialCursor={page.nextCursor}
          initialFilters={filters}
        />
      </Suspense>
      <div className="sr-only">
        <ListingGrid listings={page.data} />
      </div>
    </div>
  );
}
