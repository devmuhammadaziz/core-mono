"use client";

import { useMemo, useState } from "react";
import { ArrowDown2 } from "iconsax-react";
import { useTranslations } from "next-intl";
import { Input } from "@/components/ui/Input";

const FAQ_IDS = Array.from({ length: 12 }, (_, i) => i + 1);

export default function HelpPage() {
  const t = useTranslations("help");
  const [q, setQ] = useState("");
  const [open, setOpen] = useState<number | null>(1);

  const items = useMemo(() => {
    return FAQ_IDS.map((id) => ({
      id,
      question: t(`q${id}`),
      answer: t(`a${id}`),
    })).filter((item) => {
      const query = q.trim().toLowerCase();
      if (!query) return true;
      return (
        item.question.toLowerCase().includes(query) ||
        item.answer.toLowerCase().includes(query)
      );
    });
  }, [q, t]);

  return (
    <div className="mx-auto max-w-[800px] space-y-6 px-4 py-10 md:px-6">
      <h1 className="text-[28px] font-bold text-ink">{t("title")}</h1>
      <Input
        label={t("search")}
        value={q}
        onChange={(e) => setQ(e.target.value)}
        placeholder={t("searchPlaceholder")}
      />
      <div className="space-y-2">
        {items.map((item) => {
          const isOpen = open === item.id;
          return (
            <div key={item.id} className="rounded-[16px] bg-canvas">
              <button
                type="button"
                className="flex w-full items-center justify-between gap-3 px-4 py-4 text-left"
                onClick={() => setOpen(isOpen ? null : item.id)}
                aria-expanded={isOpen}
              >
                <span className="font-semibold text-ink">{item.question}</span>
                <ArrowDown2
                  size={16}
                  color="currentColor"
                  variant="Linear"
                  className={isOpen ? "rotate-180" : ""}
                />
              </button>
              {isOpen ? (
                <p className="px-4 pb-4 text-sm leading-6 text-muted">{item.answer}</p>
              ) : null}
            </div>
          );
        })}
      </div>
    </div>
  );
}
