"use client";

import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/Button";
import { TELEGRAM_BOT_URL } from "@/lib/constants";
import { formatPrice } from "@/lib/format";

export function TelegramBand() {
  const t = useTranslations("home.telegram");

  const cards = [
    { title: t("card1Title"), price: 210_000, meta: t("card1Meta") },
    { title: t("card2Title"), price: 320_000, meta: t("card2Meta") },
    { title: t("card3Title"), price: 175_000, meta: t("card3Meta") },
  ];

  return (
    <section className="bg-surface py-14 md:py-[88px]">
      <div className="mx-auto max-w-[1280px] px-4 md:px-6 xl:px-8">
        <div className="grid overflow-hidden rounded-[24px] bg-hero-navy md:grid-cols-2">
          <div className="space-y-4 p-6 md:p-10">
            <h2 className="text-[22px] font-bold tracking-[-0.02em] text-white md:text-[28px]">
              {t("title")}
            </h2>
            <p className="max-w-md text-sm leading-6 text-white/80">{t("body")}</p>
            <Button
              type="button"
              className="bg-primary text-white hover:bg-primary-hover"
              onClick={() =>
                window.open(TELEGRAM_BOT_URL, "_blank", "noopener,noreferrer")
              }
            >
              {t("cta")}
            </Button>
          </div>
          <div className="relative min-h-[280px] p-6 md:p-10">
            {cards.map((card, index) => (
              <div
                key={card.title}
                className="absolute left-6 right-6 rounded-[16px] bg-surface p-4 shadow-[var(--shadow-float)] md:left-10 md:right-10"
                style={{
                  top: `${24 + index * 56}px`,
                  transform: `rotate(${index === 1 ? -2 : index === 2 ? 2 : 0}deg)`,
                  zIndex: 3 - index,
                }}
              >
                <p className="text-sm font-semibold text-ink">{card.title}</p>
                <p className="mt-1 text-lg font-bold tabular-nums text-ink">
                  {formatPrice(card.price)}
                </p>
                <p className="mt-1 text-xs text-muted">{card.meta}</p>
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
