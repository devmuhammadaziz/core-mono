"use client";

import { useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import type { Listing } from "@core/shared-types";
import { Link, useRouter } from "@/i18n/routing";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { EmptyState } from "@/components/ui/EmptyState";
import {
  deleteListing,
  getMyListings,
  updateListingStatus,
} from "@/lib/mock-db";
import { useMockStore } from "@/lib/mock-db/store";
import { formatPrice } from "@/lib/format";

export default function MyListingsPage() {
  const t = useTranslations("profileListings");
  const session = useMockStore((s) => s.session);
  const router = useRouter();
  const [items, setItems] = useState<Listing[]>([]);

  async function reload() {
    const data = await getMyListings();
    setItems(data);
  }

  useEffect(() => {
    if (!session) {
      router.push("/login");
      return;
    }
    void reload();
  }, [session, router]);

  if (!session) return null;

  return (
    <div className="mx-auto max-w-[960px] space-y-6 px-4 py-8 md:px-6">
      <div className="flex items-center justify-between gap-3">
        <h1 className="text-[28px] font-bold text-ink">{t("title")}</h1>
        <Link href="/post">
          <Button size="sm">{t("create")}</Button>
        </Link>
      </div>
      {items.length === 0 ? (
        <EmptyState
          icon={<span className="text-lg font-bold">JL</span>}
          title={t("emptyTitle")}
          description={t("emptyBody")}
          actionLabel={t("create")}
          onAction={() => router.push("/post")}
        />
      ) : (
        <ul className="space-y-3">
          {items.map((item) => (
            <li key={item.id} className="rounded-[16px] bg-canvas p-4">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <p className="font-semibold text-ink">{item.title}</p>
                  <p className="text-sm text-muted">
                    {formatPrice(item.price)} · {item.address}
                  </p>
                  <div className="mt-2">
                    <Badge
                      variant={
                        item.status === "ACTIVE"
                          ? "success"
                          : item.status === "REJECTED"
                            ? "danger"
                            : "muted"
                      }
                      withDot
                    >
                      {t(`status.${item.status}`)}
                    </Badge>
                  </div>
                </div>
                <div className="flex flex-wrap gap-2">
                  <Button
                    type="button"
                    size="sm"
                    variant="secondary"
                    onClick={() => router.push(`/post?edit=${item.id}`)}
                  >
                    {t("edit")}
                  </Button>
                  {item.status === "ACTIVE" ? (
                    <Button
                      type="button"
                      size="sm"
                      variant="secondary"
                      onClick={async () => {
                        await updateListingStatus(item.id, "PAUSED");
                        toast.success(t("paused"));
                        await reload();
                      }}
                    >
                      {t("pause")}
                    </Button>
                  ) : null}
                  {item.status === "PAUSED" || item.status === "EXPIRED" ? (
                    <Button
                      type="button"
                      size="sm"
                      variant="secondary"
                      onClick={async () => {
                        await updateListingStatus(item.id, "ACTIVE");
                        toast.success(t("renewed"));
                        await reload();
                      }}
                    >
                      {t("renew")}
                    </Button>
                  ) : null}
                  {process.env.NODE_ENV !== "production" &&
                  (item.status === "PENDING_REVIEW" ||
                    item.status === "PENDING_PAYMENT") ? (
                    <Button
                      type="button"
                      size="sm"
                      onClick={async () => {
                        await updateListingStatus(item.id, "ACTIVE");
                        toast.success(t("approved"));
                        await reload();
                      }}
                    >
                      {t("simulateApprove")}
                    </Button>
                  ) : null}
                  <Button
                    type="button"
                    size="sm"
                    variant="ghost"
                    onClick={async () => {
                      if (!window.confirm(t("confirmDelete"))) return;
                      await deleteListing(item.id);
                      toast.success(t("deleted"));
                      await reload();
                    }}
                  >
                    {t("delete")}
                  </Button>
                </div>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
