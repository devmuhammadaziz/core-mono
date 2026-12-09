"use client";

import { useEffect, useMemo, useState, useTransition } from "react";
import { ArrowDown2, CloseCircle, SearchStatus, Setting4, Sort } from "iconsax-react";
import { useTranslations } from "next-intl";
import type { District, ListingCardDTO, ListingSearchParams, RoomCount } from "@core/shared-types";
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
import { getListings } from "@/lib/mock-db";
import { DISTRICTS, PRICE_MAX, PRICE_MIN } from "@/lib/constants";
import { formatPrice } from "@/lib/format";
import { useIsDesktop } from "@/hooks/useMediaQuery";
import { useMounted } from "@/hooks/useMounted";
import { SEED_LISTINGS } from "@/lib/mock-data";
import { toQuery } from "@/lib/search-params";
import { cn } from "@/lib/cn";

type Props = {
  initialData: ListingCardDTO[];
  initialTotal: number;
  initialCursor: string | null;
  initialFilters: ListingSearchParams;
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
  const [districtOpen, setDistrictOpen] = useState(false);
  const [roomsOpen, setRoomsOpen] = useState(false);
  const [priceOpen, setPriceOpen] = useState(false);
  const [moreOpen, setMoreOpen] = useState(false);
  const [saveOpen, setSaveOpen] = useState(false);
  const [districtQuery, setDistrictQuery] = useState("");
  const [scrolled, setScrolled] = useState(false);
  const [pending, startTransition] = useTransition();

  useEffect(() => {
    function onScroll() {
      setScrolled(window.scrollY > 80);
    }
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  useEffect(() => {
    let cancelled = false;
    void getListings({ ...draft, cursor: undefined, limit: 1 }).then((page) => {
      if (!cancelled) setLiveTotal(page.total);
    });
    return () => {
      cancelled = true;
    };
  }, [draft]);

  const districtCounts = useMemo(() => {
    const map = new Map<string, number>();
    for (const d of DISTRICTS) map.set(d, 0);
    for (const listing of SEED_LISTINGS) {
      map.set(listing.district, (map.get(listing.district) ?? 0) + 1);
    }
    return map;
  }, []);

  const appliedDistricts = asArray(filters.district) as District[];
  const appliedRooms = asArray(filters.rooms) as RoomCount[];
  const selectedDistricts = asArray(draft.district) as District[];
  const selectedRooms = asArray(draft.rooms) as RoomCount[];
  const priceMin = draft.priceMin ?? PRICE_MIN;
  const priceMax = draft.priceMax ?? PRICE_MAX;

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
    if (filters.q) {
      chips.push({ key: "q", label: filters.q, clear: () => ({ ...filters, q: undefined }) });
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
      chips.push({
        key: "price",
        label: `${formatPrice(filters.priceMin ?? PRICE_MIN)} – ${formatPrice(filters.priceMax ?? PRICE_MAX)}`,
        clear: () => ({ ...filters, priceMin: undefined, priceMax: undefined }),
      });
    }
    if (filters.pets) chips.push({ key: "pets", label: t("pets"), clear: () => ({ ...filters, pets: undefined }) });
    if (filters.furnished)
      chips.push({ key: "furnished", label: t("furnished"), clear: () => ({ ...filters, furnished: undefined }) });
    if (filters.verified)
      chips.push({ key: "verified", label: t("verified"), clear: () => ({ ...filters, verified: undefined }) });
    if (filters.isNew)
      chips.push({ key: "isNew", label: t("newOnly"), clear: () => ({ ...filters, isNew: undefined }) });
    return chips;
  }, [filters, t, td]);

  function navigate(next: ListingSearchParams) {
    setFilters(next);
    setDraft(next);
    const qs = toQuery(next);
    router.push(qs ? `/listings?${qs}` : "/listings");
    startTransition(async () => {
      const page = await getListings({ ...next, cursor: undefined, limit: 12 });
      setItems(page.data);
      setTotal(page.total);
      setCursor(page.nextCursor);
    });
  }

  function applyDraft() {
    navigate(draft);
    setDistrictOpen(false);
    setRoomsOpen(false);
    setPriceOpen(false);
    setMoreOpen(false);
  }

  async function loadMore() {
    if (!cursor) return;
    startTransition(async () => {
      const page = await getListings({ ...filters, cursor, limit: 12 });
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

  const districtPanel = (
    <div className="space-y-3">
      <Input
        placeholder={th("whereSearch")}
        value={districtQuery}
        onChange={(e) => setDistrictQuery(e.target.value)}
        aria-label={th("whereSearch")}
      />
      <div className="-mx-1 max-h-[280px] space-y-0.5 overflow-y-auto pr-1">
        {DISTRICTS.filter((d) =>
          td(`districts.${d}`).toLowerCase().includes(districtQuery.toLowerCase())
        ).map((d) => (
          <Checkbox
            key={d}
            layout="row"
            label={td(`districts.${d}`)}
            hint={String(districtCounts.get(d) ?? 0)}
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
                  priceMin={priceMin}
                  priceMax={priceMax}
                  onChange={({ priceMin: min, priceMax: max }) =>
                    setDraft({
                      ...draft,
                      priceMin: min > PRICE_MIN ? min : undefined,
                      priceMax: max < PRICE_MAX ? max : undefined,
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
            <Switch
              label={t("verified")}
              checked={Boolean(filters.verified)}
              onCheckedChange={(checked) =>
                navigate({ ...filters, verified: checked || undefined })
              }
            />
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
            {t("title")}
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
