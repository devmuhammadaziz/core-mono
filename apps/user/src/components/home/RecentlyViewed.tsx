"use client";

import { useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import type { DetailModel } from "@/lib/listing-map";
import { ClientListingCard } from "@/components/listings/ClientListingCard";
import { loadListing } from "@/lib/public-listings";
import { readRecentIds } from "@/lib/recent-listings";

export function RecentlyViewed() {
  const t = useTranslations("home");
  const [items, setItems] = useState<DetailModel[]>([]);

  useEffect(() => {
    const ids = readRecentIds();
    if (!ids.length) return;
    let cancel = false;
    void Promise.all(ids.map((id) => loadListing(id))).then((rows) => {
      if (cancel) return;
      setItems(rows.filter((item): item is DetailModel => item !== null));
    });
    return () => {
      cancel = true;
    };
  }, []);

  if (!items.length) return null;

  return (
    <section className="bg-canvas py-14 md:py-[88px]">
      <div className="mx-auto max-w-[1280px] space-y-6 px-4 md:px-6 xl:px-8">
        <h2 className="text-[22px] font-bold tracking-[-0.02em] text-ink md:text-[28px]">
          {t("recentlyViewed")}
        </h2>
        <div className="hide-scrollbar flex gap-4 overflow-x-auto md:grid md:grid-cols-4 md:overflow-visible">
          {items.slice(0, 8).map((listing) => (
            <ClientListingCard
              key={listing.id}
              listing={{ ...listing, furnished: listing.furnished ?? "none" }}
              className="w-[78%] shrink-0 md:w-auto"
            />
          ))}
        </div>
      </div>
    </section>
  );
}
