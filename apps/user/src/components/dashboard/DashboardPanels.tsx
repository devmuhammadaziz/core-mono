"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import { ArrowRight2, Gallery } from "iconsax-react";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { Link } from "@/i18n/routing";
import { Button } from "@/components/ui/Button";
import {
  Dialog,
  DialogBody,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/Dialog";
import { useAuth } from "@/components/auth/AuthProvider";
import { ApiError, apiDelete, apiGet, apiPost } from "@/lib/api-client";
import { loadFavoriteCards } from "@/lib/account-api";
import { BLUR_DATA_URL } from "@/lib/constants";
import { formatPrice } from "@/lib/format";
import type { ListingCardView } from "@/lib/listing-map";
import { apiOrigin } from "@/lib/public-listings";
import { cn } from "@/lib/cn";

type MineListing = {
  id: string;
  title: string;
  price: number;
  status: string;
  coverPhoto: string | null;
  photoCount: number;
  dealType: "rent" | "sale" | null;
};

const KNOWN_STATUS = [
  "PENDING_PAYMENT",
  "PENDING_REVIEW",
  "PUBLISHING",
  "ACTIVE",
  "REJECTED",
  "EXPIRED",
  "WITHDRAWN",
  "PAUSED",
] as const;

function resolveCover(url: unknown): string | null {
  if (typeof url !== "string" || !url) return null;
  if (url.startsWith("data:")) return null;
  if (url.startsWith("/api/v1/media/")) return `${apiOrigin()}${url}`;
  if (url.startsWith("http://") || url.startsWith("https://")) return url;
  return null;
}

function statusTone(status: string): string {
  if (status === "ACTIVE") return "bg-success/10 text-success";
  if (status === "PENDING_REVIEW" || status === "PUBLISHING" || status === "PENDING_PAYMENT") {
    return "bg-primary-soft text-primary";
  }
  if (status === "REJECTED") return "bg-danger/10 text-danger";
  return "bg-canvas text-muted";
}

function mineListings(payload: unknown): MineListing[] {
  if (!payload || typeof payload !== "object" || !("data" in payload)) return [];
  const data = (payload as { data?: unknown }).data;
  if (!Array.isArray(data)) return [];
  return data.flatMap((row) => {
    if (!row || typeof row !== "object") return [];
    const item = row as Record<string, unknown>;
    if (typeof item.id !== "string" || typeof item.title !== "string") return [];
    return [
      {
        id: item.id,
        title: item.title,
        price: typeof item.price === "number" ? item.price : 0,
        status: typeof item.status === "string" ? item.status : "",
        coverPhoto: resolveCover(item.coverPhoto),
        photoCount: typeof item.photoCount === "number" ? item.photoCount : 0,
        dealType: item.dealType === "rent" || item.dealType === "sale" ? item.dealType : null,
      },
    ];
  });
}

function CoverThumb({
  src,
  alt,
  photoCount,
  priority,
}: {
  src: string | null | undefined;
  alt: string;
  photoCount?: number;
  priority?: boolean;
}) {
  return (
    <div className="relative aspect-[4/3] overflow-hidden rounded-[16px] bg-canvas">
      {src ? (
        <Image
          src={src}
          alt={alt}
          fill
          sizes="(max-width: 768px) 78vw, 280px"
          className="object-cover transition-transform duration-200 ease-out group-hover:scale-[1.03]"
          placeholder="blur"
          blurDataURL={BLUR_DATA_URL}
          priority={priority}
        />
      ) : (
        <div className="absolute inset-0 bg-canvas" aria-hidden />
      )}
      {photoCount && photoCount > 1 ? (
        <span className="absolute bottom-2 right-2 inline-flex items-center gap-1 rounded-full bg-ink/70 px-2 py-0.5 text-[11px] font-semibold text-white">
          <Gallery size={14} color="currentColor" variant="Bold" aria-hidden />
          {photoCount}
        </span>
      ) : null}
    </div>
  );
}

export function OverviewPanel() {
  const t = useTranslations("dashboard");
  const status = useTranslations("profileListings.status");
  const listingT = useTranslations("listing");
  const { user } = useAuth();
  const [items, setItems] = useState<MineListing[] | null>(null);
  const [favorites, setFavorites] = useState<ListingCardView[] | null>(null);

  useEffect(() => {
    let cancelled = false;
    apiGet<unknown>("/api/v1/listings/mine")
      .then((payload) => {
        if (!cancelled) setItems(mineListings(payload));
      })
      .catch(() => {
        if (!cancelled) setItems([]);
      });
    loadFavoriteCards()
      .then((data) => {
        if (!cancelled) setFavorites(data === "unauthorized" ? [] : data);
      })
      .catch(() => {
        if (!cancelled) setFavorites([]);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const counts = {
    pending: items?.filter((i) => i.status === "PENDING_REVIEW" || i.status === "PUBLISHING").length ?? null,
    published: items?.filter((i) => i.status === "ACTIVE").length ?? null,
    rejected: items?.filter((i) => i.status === "REJECTED").length ?? null,
    archived: items?.filter((i) => i.status === "WITHDRAWN" || i.status === "EXPIRED").length ?? null,
  };

  const recent = (items ?? []).slice(0, 4);
  const favoritePreview = (favorites ?? []).slice(0, 4);

  return (
    <div className="space-y-8">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h2 className="text-[22px] font-bold tracking-[-0.02em] text-ink md:text-[28px] md:leading-[34px]">
            {t("welcome", { name: user?.name ?? "" })}
          </h2>
          <p className="mt-2 max-w-xl text-sm text-muted">{t("overviewBody")}</p>
        </div>
        <Link href="/post" className="inline-flex shrink-0">
          <Button variant="ink">{t("post")}</Button>
        </Link>
      </div>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {(
          [
            ["pending", counts.pending],
            ["published", counts.published],
            ["rejected", counts.rejected],
            ["archived", counts.archived],
          ] as const
        ).map(([key, value]) => (
          <Link
            key={key}
            href="/dashboard?tab=listings"
            className="rounded-[16px] bg-surface px-4 py-3 transition-colors duration-200 hover:bg-primary-soft"
          >
            <p className="text-xs font-medium text-muted">{t(`counts.${key}`)}</p>
            <p className="mt-1 text-[28px] font-bold tabular-nums leading-none text-ink">
              {value ?? "—"}
            </p>
          </Link>
        ))}
      </div>

      <section className="space-y-4">
        <div className="flex items-center justify-between gap-3">
          <h3 className="text-base font-semibold text-ink md:text-lg">{t("recentListings")}</h3>
          {items && items.length > 0 ? (
            <Link
              href="/dashboard?tab=listings"
              className="inline-flex items-center gap-1 text-sm font-semibold text-primary"
            >
              {t("viewAll")}
              <ArrowRight2 size={16} color="currentColor" variant="Linear" aria-hidden />
            </Link>
          ) : null}
        </div>

        {!items ? (
          <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
            {Array.from({ length: 4 }).map((_, i) => (
              <div key={i} className="h-40 animate-pulse rounded-[16px] bg-surface" />
            ))}
          </div>
        ) : recent.length === 0 ? (
          <div className="rounded-[16px] bg-surface p-6">
            <p className="text-sm text-muted">{t("listingsEmpty")}</p>
            <Link href="/post" className="mt-4 inline-flex">
              <Button>{t("post")}</Button>
            </Link>
          </div>
        ) : (
          <ul className="-mx-4 flex snap-x snap-mandatory gap-3 overflow-x-auto px-4 no-scrollbar md:mx-0 md:grid md:grid-cols-4 md:overflow-visible md:px-0">
            {recent.map((item, index) => {
              const statusKey = KNOWN_STATUS.includes(item.status as (typeof KNOWN_STATUS)[number])
                ? (item.status as (typeof KNOWN_STATUS)[number])
                : null;
              const statusLabel = statusKey ? status(statusKey) : item.status;
              const canOpen = item.status === "ACTIVE";
              const body = (
                <>
                  <CoverThumb
                    src={item.coverPhoto}
                    alt={item.title}
                    photoCount={item.photoCount}
                    priority={index === 0}
                  />
                  <div className="mt-2.5 space-y-1">
                    <span
                      className={cn(
                        "inline-flex rounded-full px-2 py-0.5 text-[11px] font-semibold",
                        statusTone(item.status),
                      )}
                    >
                      {statusLabel}
                    </span>
                    <p className="truncate text-sm font-semibold text-ink">{item.title}</p>
                    <p className="text-base font-bold tabular-nums tracking-tight text-ink">
                      {formatPrice(item.price)}
                      {item.dealType === "rent" ? (
                        <span className="ml-1 text-xs font-medium text-muted">
                          {listingT("perMonth")}
                        </span>
                      ) : null}
                    </p>
                  </div>
                </>
              );

              return (
                <li key={item.id} className="w-[78%] shrink-0 snap-start md:w-auto">
                  {canOpen ? (
                    <Link href={`/listings/${item.id}`} className="group block">
                      {body}
                    </Link>
                  ) : (
                    <div className="group block">{body}</div>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </section>

      <section className="space-y-4">
        <div className="flex items-center justify-between gap-3">
          <h3 className="text-base font-semibold text-ink md:text-lg">{t("favoritesPreview")}</h3>
          {favorites && favorites.length > 0 ? (
            <Link
              href="/favorites"
              className="inline-flex items-center gap-1 text-sm font-semibold text-primary"
            >
              {t("viewAll")}
              <ArrowRight2 size={16} color="currentColor" variant="Linear" aria-hidden />
            </Link>
          ) : null}
        </div>

        {!favorites ? (
          <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
            {Array.from({ length: 2 }).map((_, i) => (
              <div key={i} className="h-40 animate-pulse rounded-[16px] bg-surface" />
            ))}
          </div>
        ) : favoritePreview.length === 0 ? (
          <div className="rounded-[16px] bg-surface p-6">
            <p className="text-sm text-muted">{t("favoritesEmpty")}</p>
            <Link href="/listings" className="mt-4 inline-flex">
              <Button variant="secondary">{t("browse")}</Button>
            </Link>
          </div>
        ) : (
          <ul className="-mx-4 flex snap-x snap-mandatory gap-3 overflow-x-auto px-4 no-scrollbar md:mx-0 md:grid md:grid-cols-4 md:overflow-visible md:px-0">
            {favoritePreview.map((item, index) => (
              <li key={item.id} className="w-[78%] shrink-0 snap-start md:w-auto">
                <Link href={`/listings/${item.id}`} className="group block">
                  <CoverThumb
                    src={item.coverPhoto}
                    alt={item.title}
                    photoCount={item.photoCount}
                    priority={index === 0 && recent.length === 0}
                  />
                  <div className="mt-2.5 space-y-1">
                    <p className="truncate text-sm font-semibold text-ink">{item.title}</p>
                    <p className="text-base font-bold tabular-nums tracking-tight text-ink">
                      {formatPrice(item.price)}
                      {item.dealType === "rent" ? (
                        <span className="ml-1 text-xs font-medium text-muted">
                          {listingT("perMonth")}
                        </span>
                      ) : null}
                    </p>
                  </div>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}

export function ListingsPanel() {
  const t = useTranslations("dashboard");
  const status = useTranslations("profileListings.status");
  const listingT = useTranslations("listing");
  const [items, setItems] = useState<MineListing[] | null>(null);
  const [confirmId, setConfirmId] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  async function reload() {
    const payload = await apiGet<unknown>("/api/v1/listings/mine");
    setItems(mineListings(payload));
  }

  useEffect(() => {
    let cancelled = false;
    apiGet<unknown>("/api/v1/listings/mine")
      .then((payload) => {
        if (!cancelled) setItems(mineListings(payload));
      })
      .catch(() => {
        if (!cancelled) setItems([]);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  async function withdraw(id: string) {
    setBusyId(id);
    try {
      await apiPost(`/api/v1/listings/${id}/withdraw`);
      toast.success(t("archived"));
      await reload();
    } catch (error) {
      toast.error(error instanceof ApiError ? error.message : t("errors.generic"));
    } finally {
      setBusyId(null);
    }
  }

  async function remove(id: string) {
    setBusyId(id);
    try {
      await apiDelete(`/api/v1/listings/${id}`);
      toast.success(t("deleted"));
      setConfirmId(null);
      await reload();
    } catch (error) {
      toast.error(error instanceof ApiError ? error.message : t("errors.generic"));
    } finally {
      setBusyId(null);
    }
  }

  if (!items) return <div className="h-28 animate-pulse rounded-[16px] bg-surface" />;

  if (items.length === 0) {
    return (
      <div className="rounded-[16px] bg-surface p-6">
        <p className="text-sm text-muted">{t("listingsEmpty")}</p>
        <Link href="/post" className="mt-4 inline-flex">
          <Button>{t("post")}</Button>
        </Link>
      </div>
    );
  }

  return (
    <>
      <ul className="space-y-4">
        {items.map((item, index) => {
          const statusKey = KNOWN_STATUS.includes(item.status as (typeof KNOWN_STATUS)[number])
            ? (item.status as (typeof KNOWN_STATUS)[number])
            : null;
          const statusLabel = statusKey ? status(statusKey) : item.status;
          const canOpen = item.status === "ACTIVE";

          return (
            <li
              key={item.id}
              className="flex flex-col overflow-hidden rounded-[16px] bg-surface sm:flex-row"
            >
              <div className="relative aspect-[4/3] w-full shrink-0 overflow-hidden bg-canvas sm:aspect-auto sm:h-auto sm:w-44 md:w-52">
                {item.coverPhoto ? (
                  <Image
                    src={item.coverPhoto}
                    alt={item.title}
                    fill
                    sizes="(max-width: 640px) 100vw, 208px"
                    className="object-cover"
                    placeholder="blur"
                    blurDataURL={BLUR_DATA_URL}
                    priority={index === 0}
                  />
                ) : null}
                {item.photoCount > 1 ? (
                  <span className="absolute bottom-2 right-2 inline-flex items-center gap-1 rounded-full bg-ink/70 px-2 py-0.5 text-[11px] font-semibold text-white">
                    <Gallery size={14} color="currentColor" variant="Bold" aria-hidden />
                    {item.photoCount}
                  </span>
                ) : null}
              </div>

              <div className="flex min-w-0 flex-1 flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between sm:gap-4">
                <div className="min-w-0 space-y-1.5">
                  <span
                    className={cn(
                      "inline-flex rounded-full px-2.5 py-0.5 text-xs font-semibold",
                      statusTone(item.status),
                    )}
                  >
                    {statusLabel}
                  </span>
                  <p className="truncate text-base font-semibold text-ink">{item.title}</p>
                  <p className="text-lg font-bold tabular-nums tracking-tight text-ink">
                    {formatPrice(item.price)}
                    {item.dealType === "rent" ? (
                      <span className="ml-1 text-sm font-medium text-muted">
                        {listingT("perMonth")}
                      </span>
                    ) : null}
                  </p>
                </div>
                <div className="flex shrink-0 flex-wrap gap-2">
                  {canOpen ? (
                    <Link href={`/listings/${item.id}`}>
                      <Button type="button" size="sm" variant="secondary">
                        {t("openListing")}
                      </Button>
                    </Link>
                  ) : null}
                  {item.status === "ACTIVE" || item.status === "PENDING_REVIEW" ? (
                    <Button
                      type="button"
                      size="sm"
                      variant="secondary"
                      loading={busyId === item.id}
                      onClick={() => void withdraw(item.id)}
                    >
                      {t("archive")}
                    </Button>
                  ) : null}
                  <Button
                    type="button"
                    size="sm"
                    variant="ghost"
                    loading={busyId === item.id}
                    onClick={() => setConfirmId(item.id)}
                  >
                    {t("delete")}
                  </Button>
                </div>
              </div>
            </li>
          );
        })}
      </ul>

      <Dialog open={Boolean(confirmId)} onOpenChange={(open) => !open && setConfirmId(null)}>
        <DialogContent title={t("confirmDeleteTitle")} description={t("confirmDeleteBody")}>
          <DialogHeader>
            <DialogTitle>{t("confirmDeleteTitle")}</DialogTitle>
            <p className="mt-1 text-sm text-muted">{t("confirmDeleteBody")}</p>
          </DialogHeader>
          <DialogBody />
          <DialogFooter>
            <Button type="button" variant="secondary" onClick={() => setConfirmId(null)}>
              {t("cancel")}
            </Button>
            <Button
              type="button"
              variant="ink"
              loading={busyId === confirmId}
              onClick={() => confirmId && void remove(confirmId)}
            >
              {t("delete")}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}

export function FavoritesPanel() {
  const t = useTranslations("dashboard");
  const listingT = useTranslations("listing");
  const [items, setItems] = useState<ListingCardView[] | null>(null);

  useEffect(() => {
    let cancelled = false;
    loadFavoriteCards()
      .then((data) => {
        if (!cancelled) setItems(data === "unauthorized" ? [] : data);
      })
      .catch(() => {
        if (!cancelled) setItems([]);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  if (!items) {
    return (
      <div className="grid grid-cols-2 gap-3 md:grid-cols-3 lg:grid-cols-4">
        {Array.from({ length: 4 }).map((_, i) => (
          <div key={i} className="h-48 animate-pulse rounded-[16px] bg-surface" />
        ))}
      </div>
    );
  }

  if (items.length === 0) {
    return (
      <div className="rounded-[16px] bg-surface p-6">
        <p className="text-sm text-muted">{t("favoritesEmpty")}</p>
        <Link href="/listings" className="mt-4 inline-flex">
          <Button variant="secondary">{t("browse")}</Button>
        </Link>
      </div>
    );
  }

  return (
    <ul className="grid grid-cols-2 gap-3 md:grid-cols-3 lg:grid-cols-4">
      {items.map((item, index) => (
        <li key={item.id}>
          <Link href={`/listings/${item.id}`} className="group block">
            <CoverThumb
              src={item.coverPhoto}
              alt={item.title}
              photoCount={item.photoCount}
              priority={index < 2}
            />
            <div className="mt-2.5 space-y-1">
              <p className="truncate text-sm font-semibold text-ink">{item.title}</p>
              <p className="text-base font-bold tabular-nums tracking-tight text-ink">
                {formatPrice(item.price)}
                {item.dealType === "rent" ? (
                  <span className="ml-1 text-xs font-medium text-muted">
                    {listingT("perMonth")}
                  </span>
                ) : null}
              </p>
            </div>
          </Link>
        </li>
      ))}
    </ul>
  );
}
