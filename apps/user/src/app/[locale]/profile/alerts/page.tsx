"use client";

import { useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import type { SavedSearch } from "@core/shared-types";
import { useRouter } from "@/i18n/routing";
import { Button } from "@/components/ui/Button";
import { EmptyState } from "@/components/ui/EmptyState";
import { Input } from "@/components/ui/Input";
import { Switch } from "@/components/ui/Switch";
import { deleteSearch, getSavedSearches, toggleSearch } from "@/lib/mock-db";
import { useMockStore } from "@/lib/mock-db/store";
import { useMounted } from "@/hooks/useMounted";
import { toQuery } from "@/lib/search-params";

export default function AlertsPage() {
  const t = useTranslations("profileAlerts");
  const session = useMockStore((s) => s.session);
  const mounted = useMounted();
  const router = useRouter();
  const [items, setItems] = useState<SavedSearch[]>([]);

  async function reload() {
    setItems(await getSavedSearches());
  }

  useEffect(() => {
    if (!mounted) return;
    if (!session) {
      router.push("/login");
      return;
    }
    void reload();
  }, [session, router, mounted]);

  if (!mounted || !session) return null;

  return (
    <div className="mx-auto max-w-[800px] space-y-6 px-4 py-8 md:px-6">
      <h1 className="text-[28px] font-bold text-ink">{t("title")}</h1>
      {items.length === 0 ? (
        <EmptyState
          icon={<span className="text-lg font-bold">!</span>}
          title={t("emptyTitle")}
          description={t("emptyBody")}
          actionLabel={t("browse")}
          onAction={() => router.push("/listings")}
        />
      ) : (
        <ul className="space-y-3">
          {items.map((item) => (
            <li key={item.id} className="space-y-3 rounded-[16px] bg-canvas p-4">
              <Input
                value={item.name}
                onChange={async (e) => {
                  await toggleSearch(item.id, { name: e.target.value });
                  await reload();
                }}
              />
              <Switch
                label={t("notify")}
                checked={item.notifyTelegram}
                onCheckedChange={async (checked) => {
                  await toggleSearch(item.id, { notifyTelegram: checked });
                  toast.success(t("updated"));
                  await reload();
                }}
              />
              <div className="flex flex-wrap gap-2">
                <Button
                  type="button"
                  size="sm"
                  variant="secondary"
                  onClick={() => {
                    const qs = toQuery(item.params);
                    router.push(qs ? `/listings?${qs}` : "/listings");
                  }}
                >
                  {t("open")}
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="ghost"
                  onClick={async () => {
                    await deleteSearch(item.id);
                    toast.success(t("deleted"));
                    await reload();
                  }}
                >
                  {t("delete")}
                </Button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
