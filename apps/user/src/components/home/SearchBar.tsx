"use client";

import { useMemo, useState } from "react";
import { Building4, Location, SearchNormal1 } from "iconsax-react";
import { useTranslations } from "next-intl";
import type { CityId, DealType, District, RoomCount } from "@core/shared-types";
import { useRouter } from "@/i18n/routing";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/Accordion";
import { Button } from "@/components/ui/Button";
import { Combobox } from "@/components/ui/Combobox";
import {
  Drawer,
  DrawerBody,
  DrawerContent,
  DrawerFooter,
  DrawerHeader,
  DrawerTitle,
} from "@/components/ui/Drawer";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/Popover";
import { ToggleGroup } from "@/components/ui/ToggleGroup";
import { PriceRangePicker } from "@/components/search/PriceRangePicker";
import { RoomsPicker } from "@/components/search/RoomsPicker";
import { CITIES, COMPLEXES, DISTRICTS_BY_CITY, priceBoundsForDeal } from "@/lib/constants";
import { formatPrice } from "@/lib/format";
import { SEED_LISTINGS } from "@/lib/mock-data";
import { cn } from "@/lib/cn";
import { trackEvent } from "@/lib/telemetry";

export function SearchBar({ className }: { className?: string }) {
  const t = useTranslations("home");
  const td = useTranslations("listing");
  const router = useRouter();
  const [dealType, setDealType] = useState<DealType>("rent");
  const [city, setCity] = useState<CityId | "">("");
  const [district, setDistrict] = useState<District | "">("");
  const [complex, setComplex] = useState("");
  const [rooms, setRooms] = useState<RoomCount[]>([]);
  const bounds = priceBoundsForDeal(dealType);
  const [priceMin, setPriceMin] = useState(bounds.min);
  const [priceMax, setPriceMax] = useState(bounds.max);
  const [dealOpen, setDealOpen] = useState(false);
  const [whereOpen, setWhereOpen] = useState(false);
  const [roomsOpen, setRoomsOpen] = useState(false);
  const [priceOpen, setPriceOpen] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);

  function applyDealType(next: DealType) {
    const nextBounds = priceBoundsForDeal(next);
    setDealType(next);
    setPriceMin(nextBounds.min);
    setPriceMax(nextBounds.max);
    setDealOpen(false);
  }

  const cityCounts = useMemo(() => {
    const map = new Map<string, number>();
    for (const c of CITIES) map.set(c, 0);
    for (const listing of SEED_LISTINGS) {
      if (listing.dealType !== dealType) continue;
      map.set(listing.city, (map.get(listing.city) ?? 0) + 1);
    }
    return map;
  }, [dealType]);

  const districtCounts = useMemo(() => {
    const map = new Map<string, number>();
    for (const listing of SEED_LISTINGS) {
      if (listing.dealType !== dealType) continue;
      const key = `${listing.city}:${listing.district}`;
      map.set(key, (map.get(key) ?? 0) + 1);
    }
    return map;
  }, [dealType]);

  const complexCounts = useMemo(() => {
    const map = new Map<string, number>();
    for (const listing of SEED_LISTINGS) {
      if (listing.dealType !== dealType) continue;
      map.set(listing.complex, (map.get(listing.complex) ?? 0) + 1);
    }
    return map;
  }, [dealType]);

  const dealCount = useMemo(
    () => SEED_LISTINGS.filter((l) => l.dealType === dealType).length,
    [dealType]
  );

  const whereItems = useMemo(
    () => [
      {
        value: "",
        label: t("anyCity"),
        group: t("citiesGroup"),
        icon: <Location size={20} color="currentColor" className="text-muted" />,
        count: dealCount,
      },
      ...CITIES.map((value) => ({
        value: `city:${value}`,
        label: td(`cities.${value}`),
        group: t("citiesGroup"),
        icon: <Location size={20} color="currentColor" className="text-muted" />,
        count: cityCounts.get(value) ?? 0,
      })),
      ...CITIES.flatMap((cityId) =>
        DISTRICTS_BY_CITY[cityId].map((value) => ({
          value: `district:${cityId}:${value}`,
          label: `${td(`cities.${cityId}`)} · ${td(`districts.${value}`)}`,
          group: t("districtsGroup"),
          icon: <Location size={20} color="currentColor" className="text-muted" />,
          count: districtCounts.get(`${cityId}:${value}`) ?? 0,
        }))
      ),
      ...COMPLEXES.map((name) => ({
        value: `complex:${name}`,
        label: name,
        group: t("complexesGroup"),
        icon: <Building4 size={20} color="currentColor" className="text-muted" />,
        count: complexCounts.get(name) ?? 0,
      })),
    ],
    [cityCounts, complexCounts, dealCount, districtCounts, t, td]
  );

  const whereValue = complex
    ? `complex:${complex}`
    : city && district
      ? `district:${city}:${district}`
      : city
        ? `city:${city}`
        : "";

  const whereLabel = complex
    ? complex
    : city && district
      ? `${td(`cities.${city}`)} · ${td(`districts.${district}`)}`
      : city
        ? td(`cities.${city}`)
        : t("anyCity");

  const roomsLabel =
    rooms.length === 0
      ? t("anyRooms")
      : rooms
          .map((r) => (r === 0 ? t("studio") : r === 4 ? "4+" : String(r)))
          .join(", ");

  const priceTouched = priceMin > bounds.min || priceMax < bounds.max;
  const priceLabel = priceTouched
    ? `${formatPrice(priceMin)} – ${formatPrice(priceMax)}`
    : t("anyPrice");

  const dealLabel = dealType === "sale" ? t("dealSale") : t("dealRent");

  function onWhereSelect(value: string) {
    if (!value) {
      setCity("");
      setDistrict("");
      setComplex("");
    } else if (value.startsWith("city:")) {
      setCity(value.replace("city:", "") as CityId);
      setDistrict("");
      setComplex("");
    } else if (value.startsWith("district:")) {
      const parts = value.split(":");
      setCity((parts[1] ?? "") as CityId);
      setDistrict((parts[2] ?? "") as District);
      setComplex("");
    } else if (value.startsWith("complex:")) {
      setComplex(value.replace("complex:", ""));
      setCity("");
      setDistrict("");
    }
    setWhereOpen(false);
  }

  function submit() {
    const params = new URLSearchParams();
    params.set("dealType", dealType);
    if (city) params.set("city", city);
    if (district) params.set("district", district);
    if (complex) params.set("q", complex);
    if (rooms.length) params.set("rooms", rooms.join(","));
    if (priceMin > bounds.min) params.set("priceMin", String(priceMin));
    if (priceMax < bounds.max) params.set("priceMax", String(priceMax));
    trackEvent("search", { meta: { dealType } });
    setMobileOpen(false);
    router.push(`/listings?${params.toString()}`);
  }

  const dealPanel = (
    <ToggleGroup
      type="single"
      variant="pills"
      value={dealType}
      onValueChange={(v) => {
        if (v === "rent" || v === "sale") applyDealType(v);
      }}
      options={[
        { value: "rent", label: t("dealRent") },
        { value: "sale", label: t("dealSale") },
      ]}
      aria-label={t("dealType")}
    />
  );

  const wherePanel = (
    <Combobox
      items={whereItems}
      value={whereValue}
      onSelect={onWhereSelect}
      placeholder={t("whereSearch")}
      emptyLabel={t("whereEmpty")}
    />
  );

  const roomsPanel = <RoomsPicker value={rooms} onChange={setRooms} />;

  const pricePanel = (
    <PriceRangePicker
      dealType={dealType}
      priceMin={priceMin}
      priceMax={priceMax}
      onChange={({ priceMin: min, priceMax: max }) => {
        setPriceMin(min);
        setPriceMax(max);
      }}
    />
  );

  return (
    <>
      <button
        type="button"
        onClick={() => setMobileOpen(true)}
        className={cn(
          "flex h-14 w-full items-center gap-3 rounded-full bg-surface px-4 text-left shadow-[var(--shadow-float)] md:hidden",
          className
        )}
      >
        <span className="flex size-10 items-center justify-center rounded-full bg-primary text-white">
          <SearchNormal1 size={20} color="currentColor" variant="Bold" />
        </span>
        <span className="min-w-0">
          <span className="block truncate text-sm font-semibold text-ink">
            {t("mobileSearchTitle")}
          </span>
          <span className="block truncate text-xs text-muted">
            {dealLabel} · {t("mobileSearchHint")}
          </span>
        </span>
      </button>

      <div
        className={cn(
          "hidden h-[76px] w-full items-stretch rounded-2xl bg-surface p-2 shadow-[var(--shadow-float)] md:flex",
          className
        )}
      >
        <Popover open={dealOpen} onOpenChange={setDealOpen}>
          <PopoverTrigger asChild>
            <button
              type="button"
              className={cn(
                "group flex min-w-[120px] shrink-0 flex-col justify-center rounded-full px-5 py-2 text-left hover:bg-canvas",
                dealOpen && "bg-surface shadow-[var(--shadow-float)]"
              )}
            >
              <span className="text-xs font-medium text-muted">{t("dealType")}</span>
              <span className="truncate text-base font-semibold text-ink">{dealLabel}</span>
            </button>
          </PopoverTrigger>
          <PopoverContent className="min-w-[220px]" align="start">
            {dealPanel}
          </PopoverContent>
        </Popover>

        <div className="my-3 w-px bg-border" aria-hidden />

        <Popover open={whereOpen} onOpenChange={setWhereOpen}>
          <PopoverTrigger asChild>
            <button
              type="button"
              className={cn(
                "group flex min-w-0 flex-1 flex-col justify-center rounded-full px-6 py-2 text-left hover:bg-canvas",
                whereOpen && "bg-surface shadow-[var(--shadow-float)]"
              )}
            >
              <span className="text-xs font-medium text-muted">{t("where")}</span>
              <span className="truncate text-base font-semibold text-ink">{whereLabel}</span>
            </button>
          </PopoverTrigger>
          <PopoverContent className="w-[360px] !p-0" align="start">
            {wherePanel}
          </PopoverContent>
        </Popover>

        <div className="my-3 w-px bg-border" aria-hidden />

        <Popover open={roomsOpen} onOpenChange={setRoomsOpen}>
          <PopoverTrigger asChild>
            <button
              type="button"
              className={cn(
                "flex min-w-0 flex-1 flex-col justify-center rounded-full px-6 py-2 text-left hover:bg-canvas",
                roomsOpen && "bg-surface shadow-[var(--shadow-float)]"
              )}
            >
              <span className="text-xs font-medium text-muted">{t("rooms")}</span>
              <span className="truncate text-base font-semibold text-ink">{roomsLabel}</span>
            </button>
          </PopoverTrigger>
          <PopoverContent className="min-w-[300px]" align="start">
            {roomsPanel}
          </PopoverContent>
        </Popover>

        <div className="my-3 w-px bg-border" aria-hidden />

        <Popover open={priceOpen} onOpenChange={setPriceOpen}>
          <PopoverTrigger asChild>
            <button
              type="button"
              className={cn(
                "flex min-w-0 flex-1 flex-col justify-center rounded-full px-6 py-2 text-left hover:bg-canvas",
                priceOpen && "bg-surface shadow-[var(--shadow-float)]"
              )}
            >
              <span className="text-xs font-medium text-muted">{t("price")}</span>
              <span className="truncate text-base font-semibold text-ink">{priceLabel}</span>
            </button>
          </PopoverTrigger>
          <PopoverContent className="w-[360px]" align="start">
            {pricePanel}
          </PopoverContent>
        </Popover>

        <button
          type="button"
          onClick={submit}
          className="ml-2 inline-flex h-14 min-w-[120px] shrink-0 items-center justify-center gap-2 self-center rounded-full bg-primary px-5 text-white transition-colors hover:bg-primary-hover"
          aria-label={t("find")}
        >
          <SearchNormal1 size={20} color="currentColor" variant="Bold" />
          <span className="hidden font-semibold lg:inline">{t("find")}</span>
        </button>
      </div>

      <Drawer open={mobileOpen} onOpenChange={setMobileOpen}>
        <DrawerContent title={t("searchSheetTitle")} className="h-[96vh]">
          <DrawerHeader>
            <DrawerTitle>{t("searchSheetTitle")}</DrawerTitle>
          </DrawerHeader>
          <DrawerBody>
            <Accordion type="multiple" defaultValue={["deal", "where", "rooms", "price"]}>
              <AccordionItem value="deal">
                <AccordionTrigger>{t("dealType")}</AccordionTrigger>
                <AccordionContent>{dealPanel}</AccordionContent>
              </AccordionItem>
              <AccordionItem value="where">
                <AccordionTrigger>{t("where")}</AccordionTrigger>
                <AccordionContent>{wherePanel}</AccordionContent>
              </AccordionItem>
              <AccordionItem value="rooms">
                <AccordionTrigger>{t("rooms")}</AccordionTrigger>
                <AccordionContent>{roomsPanel}</AccordionContent>
              </AccordionItem>
              <AccordionItem value="price">
                <AccordionTrigger>{t("price")}</AccordionTrigger>
                <AccordionContent>{pricePanel}</AccordionContent>
              </AccordionItem>
            </Accordion>
          </DrawerBody>
          <DrawerFooter>
            <Button type="button" className="w-full" onClick={submit}>
              {t("showResults")}
            </Button>
          </DrawerFooter>
        </DrawerContent>
      </Drawer>
    </>
  );
}
