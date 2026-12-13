"use client";

import { useEffect, useMemo, useState, useTransition } from "react";
import { ArrowDown2, CloseCircle, SearchStatus, Setting4, Sort } from "iconsax-react";
import { useTranslations } from "next-intl";
import type {
  CityId,
  DealType,
  District,
  ListingSearchParams,
  RoomCount,
} from "@core/shared-types";
import { useRouter } from "@/i18n/routing";
import { Button } from "@/components/ui/Button";
import { Checkbox } from "@/components/ui/Checkbox";
import {
  Dialog,
  DialogBody,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/Dialog";
import {
  Drawer,
  DrawerBody,
  DrawerContent,
  DrawerFooter,
  DrawerHeader,
  DrawerTitle,
} from "@/components/ui/Drawer";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuTrigger,
} from "@/components/ui/DropdownMenu";
import { EmptyState } from "@/components/ui/EmptyState";
import { FilterPill } from "@/components/ui/FilterPill";
import { Input } from "@/components/ui/Input";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/Popover";
import { Switch } from "@/components/ui/Switch";
import { ToggleGroup } from "@/components/ui/ToggleGroup";
import { ListingCardSkeleton } from "@/components/listings/ListingCardSkeleton";
import { ClientListingCard } from "@/components/listings/ClientListingCard";
import { PriceRangePicker } from "@/components/search/PriceRangePicker";
import { RoomsPicker } from "@/components/search/RoomsPicker";
import { SaveSearchSheet } from "@/components/search/SaveSearchSheet";
import type { ListingCardView } from "@/lib/listing-map";
import { loadDistrictStats, loadListings } from "@/lib/public-listings";
import {
  CITIES,
  DISTRICTS_BY_CITY,
  SHOW_VERIFIED_BADGE,
  priceBoundsForDeal,
} from "@/lib/constants";
import { formatPrice } from "@/lib/format";
import { useIsDesktop } from "@/hooks/useMediaQuery";
import { useMounted } from "@/hooks/useMounted";
import { toQuery } from "@/lib/search-params";
import { cn } from "@/lib/cn";
import { trackEvent } from "@/lib/telemetry";

type Props = {
  initialData: ListingCardView[];
  initialTotal: number;
  initialCursor: string | null;
  initialFilters: ListingSearchParams;
  initialCityCounts?: Partial<Record<CityId, number>>;
};

function asArray<T>(value: T | T[] | undefined): T[] {
  if (value === undefined) return [];
  return Array.isArray(value) ? value : [value];
}

export function SearchResultsClient({
  initialData,
  initialTotal,
  initialCursor,
  initialFilters,
  initialCityCounts,
}: Props) {
  const t = useTranslations("search");
  const td = useTranslations("listing");
  const th = useTranslations("home");
  const tdDetail = useTranslations("detail");
  const router = useRouter();
  const mounted = useMounted();
  const isDesktop = useIsDesktop();
  const [filters, setFilters] = useState(initialFilters);
  const [draft, setDraft] = useState(initialFilters);
  const [items, setItems] = useState(initialData);
  const [total, setTotal] = useState(initialTotal);
  const [liveTotal, setLiveTotal] = useState(initialTotal);
  const [cursor, setCursor] = useState(initialCursor);
  const [cityOpen, setCityOpen] = useState(false);
  const [districtOpen, setDistrictOpen] = useState(false);
  const [roomsOpen, setRoomsOpen] = useState(false);
  const [priceOpen, setPriceOpen] = useState(false);
  const [moreOpen, setMoreOpen] = useState(false);
  const [saveOpen, setSaveOpen] = useState(false);
  const [districtQuery, setDistrictQuery] = useState("");
  const [scrolled, setScrolled] = useState(false);
  const [pending, startTransition] = useTransition();
  const urlFiltersKey = toQuery(initialFilters);

  useEffect(() => {
    setFilters(initialFilters);
    setDraft(initialFilters);
    setItems(initialData);
    setTotal(initialTotal);
    setLiveTotal(initialTotal);
    setCursor(initialCursor);
  }, [urlFiltersKey, initialFilters, initialData, initialTotal, initialCursor]);

  useEffect(() => {
    function onScroll() {
      setScrolled(window.scrollY > 80);
    }
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  useEffect(() => {
    let cancelled = false;
    void loadListings({ ...draft, cursor: undefined, limit: 1 }).then((page) => {
      if (!cancelled) setLiveTotal(page.total);
    });
    return () => {
      cancelled = true;
    };
  }, [draft]);

  const cityCounts = useMemo(() => {
    const map = new Map<string, number>();
    for (const [city, count] of Object.entries(initialCityCounts ?? {})) {
      if (typeof count === "number") map.set(city, count);
    }
    return map;
  }, [initialCityCounts]);

  const [districtCounts, setDistrictCounts] = useState<Map<string, number>>(new Map());

  const appliedCities = asArray(filters.city) as CityId[];
  const appliedDistricts = asArray(filters.district) as District[];
  const appliedRooms = asArray(filters.rooms) as RoomCount[];
  const selectedCities = asArray(draft.city) as CityId[];
  const cityKey = selectedCities.join(",");
  const selectedDistricts = asArray(draft.district) as District[];
  const selectedRooms = asArray(draft.rooms) as RoomCount[];
  const dealType: DealType = draft.dealType ?? filters.dealType ?? "rent";
  const bounds = priceBoundsForDeal(dealType);
  const priceMin = draft.priceMin ?? bounds.min;
  const priceMax = draft.priceMax ?? bounds.max;

  useEffect(() => {
    if (!districtOpen) return;
    const cities = cityKey ? (cityKey.split(",") as CityId[]) : [];
    if (!cities.length) {
      setDistrictCounts(new Map());
      return;
    }
    let cancel = false;
    void loadDistrictStats({ cities, dealType }).then((rows) => {
      if (cancel) return;
      setDistrictCounts(new Map(rows.map((row) => [row.district, row.listingCount])));
    });
    return () => {
      cancel = true;
    };
  }, [cityKey, dealType, districtOpen]);

  const districtChoices = useMemo(() => {
    const cities = selectedCities.length ? selectedCities : [...CITIES];
    const seen = new Set<District>();
    const out: District[] = [];
    for (const city of cities) {
      for (const d of DISTRICTS_BY_CITY[city]) {
        if (!seen.has(d)) {
          seen.add(d);
          out.push(d);
        }
      }
    }
    return out;
  }, [selectedCities]);

  const moreCount = [
    draft.pets,
    draft.children,
    draft.furnished,
    draft.isNew,
    draft.notFirstFloor,
    draft.notLastFloor,
    draft.buildingType,
    draft.areaMin,
    draft.areaMax,
  ].filter(Boolean).length;

  const activeChips = useMemo(() => {
    const chips: { key: string; label: string; clear: () => ListingSearchParams }[] = [];
    if (filters.dealType) {
      chips.push({
        key: "deal",
        label: filters.dealType === "sale" ? th("dealSale") : th("dealRent"),
        clear: () => ({
          ...filters,
          dealType: undefined,
          priceMin: undefined,
          priceMax: undefined,
        }),
      });
    }
    if (filters.q) {
      chips.push({ key: "q", label: filters.q, clear: () => ({ ...filters, q: undefined }) });
    }
    for (const c of asArray(filters.city)) {
      chips.push({
        key: `c-${c}`,
        label: td(`cities.${c}`),
        clear: () => {
          const list = asArray(filters.city).filter((x) => x !== c);
          return { ...filters, city: list.length ? list : undefined };
        },
      });
    }
    for (const d of asArray(filters.district)) {
      chips.push({
        key: `d-${d}`,
        label: td(`districts.${d}`),
        clear: () => {
          const list = asArray(filters.district).filter((x) => x !== d);
          return { ...filters, district: list.length ? list : undefined };
        },
      });
    }
    for (const r of asArray(filters.rooms)) {
      chips.push({
        key: `r-${r}`,
        label: r === 0 ? td("studio") : `${r}`,
        clear: () => {
          const list = asArray(filters.rooms).filter((x) => x !== r);
          return { ...filters, rooms: list.length ? list : undefined };
        },
      });
    }
    if (filters.priceMin || filters.priceMax) {
      const chipBounds = priceBoundsForDeal(filters.dealType ?? "rent");
      chips.push({
        key: "price",
        label: `${formatPrice(filters.priceMin ?? chipBounds.min)} – ${formatPrice(filters.priceMax ?? chipBounds.max)}`,
        clear: () => ({ ...filters, priceMin: undefined, priceMax: undefined }),
      });
    }
    if (filters.pets) chips.push({ key: "pets", label: t("pets"), clear: () => ({ ...filters, pets: undefined }) });
    if (filters.furnished)
      chips.push({ key: "furnished", label: t("furnished"), clear: () => ({ ...filters, furnished: undefined }) });
    if (SHOW_VERIFIED_BADGE && filters.verified)
      chips.push({ key: "verified", label: t("verified"), clear: () => ({ ...filters, verified: undefined }) });
    if (filters.isNew)
      chips.push({ key: "isNew", label: t("newOnly"), clear: () => ({ ...filters, isNew: undefined }) });
    return chips;
  }, [filters, t, td, th]);

  function navigate(next: ListingSearchParams) {
    setFilters(next);
    setDraft(next);
    const qs = toQuery(next);
    router.push(qs ? `/listings?${qs}` : "/listings");
    startTransition(async () => {
      const page = await loadListings({ ...next, cursor: undefined, limit: 12 });
      setItems(page.data);
      setTotal(page.total);
      setCursor(page.nextCursor);
    });
  }

  function applyDraft() {
    trackEvent("search");
    navigate(draft);
    setDistrictOpen(false);
    setRoomsOpen(false);
    setPriceOpen(false);
    setMoreOpen(false);
  }

  async function loadMore() {
    if (!cursor) return;
    startTransition(async () => {
      const page = await loadListings({ ...filters, cursor, limit: 12 });
      setItems((prev) => [...prev, ...page.data]);
      setCursor(page.nextCursor);
      setTotal(page.total);
    });
  }

  const sortLabel =
    filters.sort === "price_asc"
      ? t("sortPriceAsc")
      : filters.sort === "price_desc"
        ? t("sortPriceDesc")
        : filters.sort === "area_desc"
          ? t("sortArea")
          : t("sortNewest");

  const cityPanel = (
    <div className="space-y-3">
      <div className="-mx-1 max-h-[280px] space-y-0.5 overflow-y-auto pr-1">
        {CITIES.map((c) => (
          <Checkbox
            key={c}
            layout="row"
            label={td(`cities.${c}`)}
            hint={cityCounts.has(c) ? String(cityCounts.get(c)) : undefined}
            checked={selectedCities.includes(c)}
            onCheckedChange={(checked) => {
              const next = checked
                ? [...selectedCities, c]
                : selectedCities.filter((x) => x !== c);
              setDraft({ ...draft, city: next.length ? next : undefined, district: undefined });
            }}
          />
        ))}
      </div>
    </div>
  );

  const districtPanel = (
    <div className="space-y-3">
      <Input
        placeholder={th("whereSearch")}
        value={districtQuery}
        onChange={(e) => setDistrictQuery(e.target.value)}
        aria-label={th("whereSearch")}
      />
      <div className="-mx-1 max-h-[280px] space-y-0.5 overflow-y-auto pr-1">
        {districtChoices
          .filter((d) =>
            td(`districts.${d}`).toLowerCase().includes(districtQuery.toLowerCase())
          )
          .map((d) => (
            <Checkbox
              key={d}
              layout="row"
              label={td(`districts.${d}`)}
              hint={districtCounts.has(d) ? String(districtCounts.get(d)) : undefined}
              checked={selectedDistricts.includes(d)}
              onCheckedChange={(checked) => {
                const next = checked
                  ? [...selectedDistricts, d]
                  : selectedDistricts.filter((x) => x !== d);
                setDraft({ ...draft, district: next.length ? next : undefined });
              }}
            />
          ))}
      </div>
    </div>
  );

  const morePanel = (
    <div className="space-y-6">
      <div className="space-y-1">
        <Switch
          layout="row"
          label={t("pets")}
          checked={Boolean(draft.pets)}
          onCheckedChange={(checked) => setDraft({ ...draft, pets: checked || undefined })}
        />
        <Switch
          layout="row"
          label={t("children")}
          checked={Boolean(draft.children)}
          onCheckedChange={(checked) =>
            setDraft({ ...draft, children: checked || undefined })
          }
        />
        <Switch
          layout="row"
          label={t("furnished")}
          checked={Boolean(draft.furnished)}
          onCheckedChange={(checked) =>
            setDraft({ ...draft, furnished: checked ? "full" : undefined })
          }
        />
        <Switch
          layout="row"
          label={t("newOnly")}
          checked={Boolean(draft.isNew)}
          onCheckedChange={(checked) => setDraft({ ...draft, isNew: checked || undefined })}
        />
      </div>
      <div className="space-y-2">
        <p className="text-sm font-semibold text-ink">{t("floor")}</p>
        <div className="space-y-1">
          <Switch
            layout="row"
            label={t("notFirstFloor")}
            checked={Boolean(draft.notFirstFloor)}
            onCheckedChange={(checked) =>
              setDraft({ ...draft, notFirstFloor: checked || undefined })
            }
          />
          <Switch
            layout="row"
            label={t("notLastFloor")}
            checked={Boolean(draft.notLastFloor)}
            onCheckedChange={(checked) =>
              setDraft({ ...draft, notLastFloor: checked || undefined })
            }
          />
        </div>
      </div>
      <div className="space-y-3">
        <p className="text-sm font-semibold text-ink">{t("buildingType")}</p>
        <ToggleGroup
          type="single"
          variant="rooms"
          value={typeof draft.buildingType === "string" ? draft.buildingType : ""}
          onValueChange={(v) =>
            setDraft({
              ...draft,
              buildingType: (typeof v === "string" && v
                ? v
                : undefined) as ListingSearchParams["buildingType"],
            })
          }
          options={[
            { value: "monolith", label: tdDetail("buildingType.monolith") },
            { value: "brick", label: tdDetail("buildingType.brick") },
            { value: "panel", label: tdDetail("buildingType.panel") },
          ]}
        />
      </div>
    </div>
  );

  const footerActions = (
    <div className="flex gap-2">
      <Button
        type="button"
        variant="ghost"
        className="flex-1"
        onClick={() => {
          setDraft({});
          navigate({});
          setMoreOpen(false);
        }}
      >
        {t("clearAll")}
      </Button>
      <Button type="button" className="flex-1" onClick={applyDraft}>
        {t("showListings", { count: liveTotal })}
      </Button>
    </div>
  );

  return (
    <div className="space-y-6">
      <div
        className={cn(
          "sticky top-[72px] z-30 -mx-4 space-y-3 bg-surface/95 px-4 py-3 backdrop-blur-sm md:-mx-6 md:px-6 xl:-mx-8 xl:px-8",
          scrolled && "border-b border-border"
        )}
      >
        <div className="flex items-center gap-2">
          <div className="edge-fade-x-end no-scrollbar flex min-w-0 flex-1 items-center gap-2 overflow-x-auto py-0.5">
            <Popover>
              <PopoverTrigger asChild>
                <FilterPill active={Boolean(filters.dealType)}>
                  {filters.dealType === "sale"
                    ? th("dealSale")
                    : filters.dealType === "rent"
                      ? th("dealRent")
                      : th("dealType")}
                </FilterPill>
              </PopoverTrigger>
              <PopoverContent className="min-w-[220px]" align="start" collisionPadding={16}>
                <ToggleGroup
                  type="single"
                  variant="pills"
                  value={dealType}
                  onValueChange={(v) => {
                    if (v !== "rent" && v !== "sale") return;
                    const nextBounds = priceBoundsForDeal(v);
                    const next = {
                      ...filters,
                      dealType: v as DealType,
                      priceMin: undefined,
                      priceMax: undefined,
                    };
                    setDraft({
                      ...next,
                      priceMin: nextBounds.min,
                      priceMax: nextBounds.max,
                    });
                    navigate(next);
                  }}
                  options={[
                    { value: "rent", label: th("dealRent") },
                    { value: "sale", label: th("dealSale") },
                  ]}
                  aria-label={th("dealType")}
                />
              </PopoverContent>
            </Popover>

            <Popover
              open={cityOpen}
              onOpenChange={(open) => {
                setCityOpen(open);
                if (open) setDraft(filters);
              }}
            >
              <PopoverTrigger asChild>
                <FilterPill active={appliedCities.length > 0} count={appliedCities.length}>
                  {t("city")}
                </FilterPill>
              </PopoverTrigger>
              <PopoverContent className="w-[320px]" align="start" collisionPadding={16}>
                {cityPanel}
                <div className="mt-3 flex gap-2 border-t border-border pt-3">
                  <Button
                    type="button"
                    variant="ghost"
                    className="flex-1"
                    onClick={() => setDraft({ ...draft, city: undefined, district: undefined })}
                  >
                    {t("reset")}
                  </Button>
                  <Button type="button" className="flex-1" onClick={applyDraft}>
                    {t("showCount", { count: liveTotal })}
                  </Button>
                </div>
              </PopoverContent>
            </Popover>

            <Popover
              open={districtOpen}
              onOpenChange={(open) => {
                setDistrictOpen(open);
                if (open) setDraft(filters);
              }}
            >
              <PopoverTrigger asChild>
                <FilterPill active={appliedDistricts.length > 0} count={appliedDistricts.length}>
                  {t("district")}
                </FilterPill>
              </PopoverTrigger>
              <PopoverContent className="w-[320px]" align="start" collisionPadding={16}>
                {districtPanel}
                <div className="mt-3 flex gap-2 border-t border-border pt-3">
                  <Button
                    type="button"
                    variant="ghost"
                    className="flex-1"
                    onClick={() => setDraft({ ...draft, district: undefined })}
                  >
                    {t("reset")}
                  </Button>
                  <Button type="button" className="flex-1" onClick={applyDraft}>
                    {t("showCount", { count: liveTotal })}
                  </Button>
                </div>
              </PopoverContent>
            </Popover>

            <Popover
              open={roomsOpen}
              onOpenChange={(open) => {
                setRoomsOpen(open);
                if (open) setDraft(filters);
              }}
            >
              <PopoverTrigger asChild>
                <FilterPill active={appliedRooms.length > 0} count={appliedRooms.length}>
                  {appliedRooms.length
                    ? `${t("rooms")} · ${appliedRooms.map((r) => (r === 0 ? th("studio") : r === 4 ? "4+" : r)).join(",")}`
                    : t("rooms")}
                </FilterPill>
              </PopoverTrigger>
              <PopoverContent className="w-max min-w-[280px]" align="start" collisionPadding={16}>
                <RoomsPicker
                  value={selectedRooms}
                  onChange={(rooms) =>
                    setDraft({ ...draft, rooms: rooms.length ? rooms : undefined })
                  }
                />
                <div className="mt-4">
                  <Button type="button" className="w-full" onClick={applyDraft}>
                    {t("showCount", { count: liveTotal })}
                  </Button>
                </div>
              </PopoverContent>
            </Popover>

            <Popover
              open={priceOpen}
              onOpenChange={(open) => {
                setPriceOpen(open);
                if (open) setDraft(filters);
              }}
            >
              <PopoverTrigger asChild>
                <FilterPill
                  active={Boolean(filters.priceMin || filters.priceMax)}
                >
                  {filters.priceMax
                    ? `${t("price")} · ${formatPrice(filters.priceMax)}`
                    : t("price")}
                </FilterPill>
              </PopoverTrigger>
              <PopoverContent className="w-[360px]" align="start" collisionPadding={16}>
                <PriceRangePicker
                  dealType={dealType}
                  priceMin={priceMin}
                  priceMax={priceMax}
                  onChange={({ priceMin: min, priceMax: max }) =>
                    setDraft({
                      ...draft,
                      priceMin: min > bounds.min ? min : undefined,
                      priceMax: max < bounds.max ? max : undefined,
                    })
                  }
                />
                <div className="mt-4">
                  <Button type="button" className="w-full" onClick={applyDraft}>
                    {t("showCount", { count: liveTotal })}
                  </Button>
                </div>
              </PopoverContent>
            </Popover>

            <FilterPill
              active={moreCount > 0}
              count={moreCount || undefined}
              onClick={() => {
                setDraft(filters);
                setMoreOpen(true);
              }}
            >
              <Setting4 size={16} color="currentColor" />
              {t("more")}
            </FilterPill>
          </div>

          <div className="hidden shrink-0 items-center gap-3 md:flex">
            {SHOW_VERIFIED_BADGE ? (
              <Switch
                label={t("verified")}
                checked={Boolean(filters.verified)}
                onCheckedChange={(checked) =>
                  navigate({ ...filters, verified: checked || undefined })
                }
              />
            ) : null}
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <button
                  type="button"
                  className="inline-flex h-10 items-center gap-2 whitespace-nowrap rounded-full border border-border px-4 text-sm font-semibold text-ink hover:bg-canvas"
                >
                  <Sort size={16} color="currentColor" />
                  {sortLabel}
                  <ArrowDown2 size={14} color="currentColor" />
                </button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                <DropdownMenuRadioGroup
                  value={filters.sort ?? "newest"}
                  onValueChange={(value) =>
                    navigate({
                      ...filters,
                      sort: value as ListingSearchParams["sort"],
                    })
                  }
                >
                  <DropdownMenuRadioItem value="newest">{t("sortNewest")}</DropdownMenuRadioItem>
                  <DropdownMenuRadioItem value="price_asc">
                    {t("sortPriceAsc")}
                  </DropdownMenuRadioItem>
                  <DropdownMenuRadioItem value="price_desc">
                    {t("sortPriceDesc")}
                  </DropdownMenuRadioItem>
                  <DropdownMenuRadioItem value="area_desc">{t("sortArea")}</DropdownMenuRadioItem>
                </DropdownMenuRadioGroup>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </div>

        {activeChips.length ? (
          <div className="flex flex-wrap items-center gap-2">
            {activeChips.map((chip) => (
              <button
                key={chip.key}
                type="button"
                className="inline-flex h-9 items-center gap-2 whitespace-nowrap rounded-full bg-primary-soft px-3 text-sm font-medium text-primary"
                onClick={() => navigate(chip.clear())}
              >
                {chip.label}
                <CloseCircle size={16} color="currentColor" />
              </button>
            ))}
            <Button type="button" variant="ghost" size="sm" onClick={() => navigate({})}>
              {t("clearAll")}
            </Button>
          </div>
        ) : null}
      </div>

      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-[22px] font-bold tracking-[-0.02em] text-ink md:text-[28px]">
            {filters.dealType === "sale"
              ? t("titleSale")
              : filters.dealType === "rent"
                ? t("titleRent")
                : t("title")}
          </h1>
          <p className="text-sm text-muted">{t("count", { count: total })}</p>
        </div>
        <Button type="button" variant="secondary" size="sm" onClick={() => setSaveOpen(true)}>
          {t("saveSearch")}
        </Button>
      </div>

      {items.length === 0 ? (
        <EmptyState
          icon={<SearchStatus size={24} color="currentColor" variant="Bold" />}
          title={t("emptyTitle")}
          description={t("emptyBody")}
          actionLabel={t("clearAll")}
          onAction={() => navigate({})}
        />
      ) : (
        <div
          className={cn(
            "grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4",
            pending && "opacity-70"
          )}
        >
          {items.map((listing, index) => (
            <ClientListingCard key={listing.id} listing={listing} priority={index < 2} />
          ))}
        </div>
      )}

      {pending ? (
        <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4">
          {Array.from({ length: 3 }).map((_, i) => (
            <ListingCardSkeleton key={i} />
          ))}
        </div>
      ) : null}

      {cursor ? (
        <div className="flex justify-center pt-2">
          <Button type="button" variant="secondary" loading={pending} onClick={() => void loadMore()}>
            {t("loadMore")}
          </Button>
        </div>
      ) : null}

      {mounted && isDesktop ? (
        <Dialog open={moreOpen} onOpenChange={setMoreOpen}>
          <DialogContent title={t("filters")} className="w-[560px]">
            <DialogHeader>
              <DialogTitle>{t("filters")}</DialogTitle>
            </DialogHeader>
            <DialogBody>{morePanel}</DialogBody>
            <DialogFooter>{footerActions}</DialogFooter>
          </DialogContent>
        </Dialog>
      ) : (
        <Drawer open={moreOpen} onOpenChange={setMoreOpen}>
          <DrawerContent title={t("filters")}>
            <DrawerHeader>
              <DrawerTitle>{t("filters")}</DrawerTitle>
            </DrawerHeader>
            <DrawerBody>{morePanel}</DrawerBody>
            <DrawerFooter>{footerActions}</DrawerFooter>
          </DrawerContent>
        </Drawer>
      )}

      <SaveSearchSheet open={saveOpen} onOpenChange={setSaveOpen} params={filters} />
    </div>
  );
}
