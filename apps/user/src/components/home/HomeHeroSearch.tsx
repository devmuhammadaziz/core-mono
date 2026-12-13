"use client";

import dynamic from "next/dynamic";
import type { CityId, DealType } from "@core/shared-types";
import { Skeleton } from "@/components/ui/Skeleton";

const SearchBar = dynamic(() => import("./SearchBar").then((mod) => mod.SearchBar), {
  ssr: false,
  loading: () => <Skeleton className="h-[76px] w-full rounded-2xl shadow-[0_8px_30px_rgba(11,18,32,0.10)]" />,
});

type Props = {
  cityCounts?: Partial<Record<CityId, number>>;
  dealCounts?: Partial<Record<DealType, number>>;
};

export function HomeHeroSearch({ cityCounts, dealCounts }: Props) {
  return <SearchBar cityCounts={cityCounts} dealCounts={dealCounts} />;
}
