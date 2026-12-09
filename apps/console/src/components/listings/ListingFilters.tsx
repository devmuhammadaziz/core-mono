"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { CITIES, districtsForCity } from "@core/shared-types";
import { Select } from "@/components/ui/Select";
import { cityLabel, isCityId, titleLabel } from "@/lib/labels";

export function ListingFilters({ city, district }: { city?: string; district?: string }) {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const districts = isCityId(city) ? districtsForCity(city) : [];

  function push(nextCity: string | undefined, nextDistrict: string | undefined) {
    const search = new URLSearchParams(params.toString());
    if (nextCity) search.set("city", nextCity);
    else search.delete("city");
    if (nextDistrict) search.set("district", nextDistrict);
    else search.delete("district");
    const qs = search.toString();
    router.replace(qs ? `${pathname}?${qs}` : pathname);
  }

  return (
    <div className="flex flex-wrap gap-2">
      <Select
        ariaLabel="City"
        value={city ?? "all"}
        options={[{ value: "all", label: "All cities" }, ...CITIES.map((item) => ({ value: item, label: cityLabel(item) }))]}
        onValueChange={(value) => {
          if (value === "all") {
            push(undefined, undefined);
            return;
          }
          if (!isCityId(value)) return;
          const allowed = new Set<string>(districtsForCity(value));
          push(value, district && allowed.has(district) ? district : undefined);
        }}
      />
      <Select
        ariaLabel="District"
        value={district ?? "all"}
        disabled={!isCityId(city)}
        options={[
          { value: "all", label: isCityId(city) ? "All districts" : "Choose a city" },
          ...districts.map((item) => ({ value: item, label: titleLabel(item) })),
        ]}
        onValueChange={(value) => push(isCityId(city) ? city : undefined, value === "all" ? undefined : value)}
      />
    </div>
  );
}
