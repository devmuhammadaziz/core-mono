"use client";

import {
  Building4,
  Courthouse,
  HeartTick,
  Home2,
  Rank,
  Routing,
  StatusUp,
  Timer1,
} from "iconsax-react";
import { useTranslations } from "next-intl";
import { useRouter } from "@/i18n/routing";
import { cn } from "@/lib/cn";

const ITEMS = [
  { key: "studio", icon: Home2, query: "rooms=0" },
  { key: "one", icon: Building4, query: "rooms=1" },
  { key: "two", icon: Building4, query: "rooms=2" },
  { key: "three", icon: Courthouse, query: "rooms=3" },
  { key: "four", icon: Courthouse, query: "rooms=4" },
  { key: "nearMetro", icon: Routing, query: "nearMetro=1" },
  { key: "furnished", icon: StatusUp, query: "furnished=1" },
  { key: "pets", icon: HeartTick, query: "pets=1" },
  { key: "cheapest", icon: Rank, query: "sort=price_asc" },
  { key: "newToday", icon: Timer1, query: "sort=newest" },
] as const;

export function CategoryRail() {
  const t = useTranslations("home.categories");
  const router = useRouter();

  return (
    <div className="sticky top-[72px] z-30 border-b border-border bg-surface/95 backdrop-blur-sm">
      <div className="mx-auto max-w-[1280px] px-4 md:px-6 xl:px-8">
        <div className="hide-scrollbar flex gap-6 overflow-x-auto py-3">
          {ITEMS.map((item) => {
            const Icon = item.icon;
            return (
              <button
                key={item.key}
                type="button"
                onClick={() => router.push(`/listings?${item.query}`)}
                className={cn(
                  "group flex min-w-[72px] shrink-0 flex-col items-center gap-1.5 border-b-2 border-transparent pb-2 text-muted transition-colors duration-200 hover:text-ink"
                )}
              >
                <Icon size={24} color="currentColor" variant="Linear" />
                <span className="text-xs font-medium whitespace-nowrap">
                  {t(item.key)}
                </span>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
