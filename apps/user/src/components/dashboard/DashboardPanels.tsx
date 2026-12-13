"use client";

import { useEffect, useState } from "react";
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
import { formatPrice } from "@/lib/format";

export function OverviewPanel() {
  const t = useTranslations("dashboard");
  const { user } = useAuth();
  const [counts, setCounts] = useState<{ pending: number; published: number; rejected: number; archived: number } | null>(
    null,
  );

  useEffect(() => {
    let cancelled = false;
    apiGet<unknown>("/api/v1/listings/mine")
      .then((payload) => {
        if (cancelled) return;
        const items = mineListings(payload);
        setCounts({
          pending: items.filter((i) => i.status === "PENDING_REVIEW" || i.status === "PUBLISHING").length,
          published: items.filter((i) => i.status === "ACTIVE").length,
          rejected: items.filter((i) => i.status === "REJECTED").length,
          archived: items.filter((i) => i.status === "WITHDRAWN" || i.status === "EXPIRED").length,
        });
      })
      .catch(() => {
        if (!cancelled) setCounts({ pending: 0, published: 0, rejected: 0, archived: 0 });
      });
    return () => {
      cancelled = true;
    };
  }, []);

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-[22px] font-bold tracking-[-0.02em] text-ink">{t("welcome", { name: user?.name ?? "" })}</h2>
        <p className="mt-2 max-w-xl text-sm text-muted">{t("overviewBody")}</p>
      </div>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {(
          [
            ["pending", counts?.pending],
            ["published", counts?.published],
            ["rejected", counts?.rejected],
            ["archived", counts?.archived],
          ] as const
        ).map(([key, value]) => (
          <div key={key} className="rounded-[16px] bg-surface p-4">
            <p className="text-xs font-medium text-muted">{t(`counts.${key}`)}</p>
            <p className="mt-1 text-[28px] font-bold tabular-nums text-ink">{value ?? "—"}</p>
          </div>
        ))}
      </div>
      <div className="grid gap-3 sm:grid-cols-3">
        <Link href="/dashboard?tab=listings" className="rounded-[16px] bg-surface p-4 font-semibold text-ink hover:bg-primary-soft">
          {t("listings")}
        </Link>
        <Link href="/favorites" className="rounded-[16px] bg-surface p-4 font-semibold text-ink hover:bg-primary-soft">
          {t("favorites")}
        </Link>
        <Link href="/dashboard?tab=settings" className="rounded-[16px] bg-surface p-4 font-semibold text-ink hover:bg-primary-soft">
          {t("settings")}
        </Link>
      </div>
      <Link href="/post" className="inline-flex">
        <Button variant="ink">{t("post")}</Button>
      </Link>
    </div>
  );
}

type MineListing = {
  id: string;
  title: string;
  price: number;
  status: string;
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
      },
    ];
  });
}

export function ListingsPanel() {
  const t = useTranslations("dashboard");
  const status = useTranslations("profileListings.status");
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
      <ul className="space-y-3">
        {items.map((item) => (
          <li key={item.id} className="flex flex-col gap-3 rounded-[16px] bg-surface p-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="min-w-0">
              <p className="truncate font-semibold text-ink">{item.title}</p>
              <p className="text-sm tabular-nums text-muted">{formatPrice(item.price)}</p>
              <p className="mt-1 text-sm text-muted">
                {(KNOWN_STATUS as readonly string[]).includes(item.status)
                  ? status(item.status as (typeof KNOWN_STATUS)[number])
                  : item.status}
              </p>
            </div>
            <div className="flex shrink-0 flex-wrap gap-2">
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
          </li>
        ))}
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
  const [count, setCount] = useState<number | null>(null);

  useEffect(() => {
    let cancelled = false;
    loadFavoriteCards()
      .then((data) => {
        if (!cancelled) setCount(data === "unauthorized" ? 0 : data.length);
      })
      .catch(() => {
        if (!cancelled) setCount(0);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  return (
    <div className="rounded-[16px] bg-surface p-6">
      <p className="text-[28px] font-bold tabular-nums text-ink">{count ?? "—"}</p>
      <p className="mt-1 text-sm text-muted">{count ? t("favorites") : t("favoritesEmpty")}</p>
      <Link href={count ? "/favorites" : "/listings"} className="mt-4 inline-flex">
        <Button variant="secondary">{t("browse")}</Button>
      </Link>
    </div>
  );
}
