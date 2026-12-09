import { getTranslations, setRequestLocale } from "next-intl/server";
import { Link } from "@/i18n/routing";
import { Button } from "@/components/ui/Button";
import { StaticShell } from "@/components/static/StaticShell";
import { PRICING_PLANS } from "@/lib/constants";
import { formatPrice } from "@/lib/format";

type Props = { params: Promise<{ locale: string }> };

export default async function PricingPage({ params }: Props) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations("pricing");

  return (
    <StaticShell title={t("title")}>
      <p>{t("intro")}</p>
      <div className="grid gap-4 pt-2 md:grid-cols-3">
        {PRICING_PLANS.map((plan) => (
          <div
            key={plan.id}
            className="flex flex-col rounded-[20px] bg-canvas p-5 text-ink"
          >
            <p className="text-lg font-bold">{t(`plans.${plan.id}.name`)}</p>
            <p className="mt-2 text-3xl font-bold tabular-nums">
              {formatPrice(plan.priceKzt)}
            </p>
            <p className="mt-2 text-sm text-muted">{t(`plans.${plan.id}.desc`)}</p>
            <Link href="/post" className="mt-auto pt-4">
              <Button className="w-full" variant={plan.id === "max" ? "primary" : "secondary"}>
                {t("choose")}
              </Button>
            </Link>
          </div>
        ))}
      </div>
    </StaticShell>
  );
}
