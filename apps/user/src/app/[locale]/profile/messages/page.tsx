"use client";

import { useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import type { InboxMessage } from "@core/shared-types";
import { Link, useRouter } from "@/i18n/routing";
import { EmptyState } from "@/components/ui/EmptyState";
import { getMessages } from "@/lib/mock-db";
import { useMockStore } from "@/lib/mock-db/store";

export default function MessagesPage() {
  const t = useTranslations("profileMessages");
  const session = useMockStore((s) => s.session);
  const router = useRouter();
  const [items, setItems] = useState<InboxMessage[]>([]);

  useEffect(() => {
    if (!session) {
      router.push("/login");
      return;
    }
    void getMessages().then(setItems);
  }, [session, router]);

  if (!session) return null;

  return (
    <div className="mx-auto max-w-[800px] space-y-6 px-4 py-8 md:px-6">
      <h1 className="text-[28px] font-bold text-ink">{t("title")}</h1>
      {items.length === 0 ? (
        <EmptyState
          icon={<span className="text-lg font-bold">@</span>}
          title={t("emptyTitle")}
          description={t("emptyBody")}
        />
      ) : (
        <ul className="space-y-3">
          {items.map((item) => (
            <li key={item.id} className="rounded-[16px] bg-canvas p-4">
              <Link
                href={`/listings/${item.listingId}`}
                className="font-semibold text-ink hover:text-primary"
              >
                {item.listingTitle}
              </Link>
              <p className="mt-2 text-sm text-muted">{item.body}</p>
              <p className="mt-2 text-xs text-muted">
                {new Date(item.createdAt).toLocaleString()}
              </p>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
