"use client";

import { useTranslations } from "next-intl";
import { useRouter } from "@/i18n/routing";
import { Chip } from "@/components/ui/Chip";
import { QUICK_FILTERS, type QuickFilter } from "@/lib/constants";

export function QuickFilterChips() {
  const t = useTranslations("home.quick");
  const router = useRouter();

  function apply(filter: QuickFilter) {
    const params = new URLSearchParams();
    if (filter === "nearMetro") params.set("nearMetro", "1");
    if (filter === "furnished") params.set("furnished", "1");
    if (filter === "pets") params.set("pets", "1");
    if (filter === "newToday") params.set("sort", "newest");
    if (filter === "cheapest") params.set("sort", "price_asc");
    router.push(`/listings?${params.toString()}`);
  }

  return (
    <div className="hide-scrollbar flex gap-2 overflow-x-auto pb-1">
      {QUICK_FILTERS.filter((f) => f !== "cheapest").map((filter) => (
        <Chip key={filter} className="shrink-0" onClick={() => apply(filter)}>
          {t(filter)}
        </Chip>
      ))}
    </div>
  );
}
