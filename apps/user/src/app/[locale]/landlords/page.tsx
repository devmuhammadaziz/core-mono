import { getTranslations, setRequestLocale } from "next-intl/server";
import { Link } from "@/i18n/routing";
import { Button } from "@/components/ui/Button";
import { StaticShell } from "@/components/static/StaticShell";
import { PRICING_PLANS } from "@/lib/constants";
import { formatPrice } from "@/lib/format";

type Props = { params: Promise<{ locale: string }> };

export default async function LandlordsPage({ params }: Props) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations("landlords");

  return (
    <StaticShell title={t("title")}>
      <p>{t("intro")}</p>
      <ul className="list-disc space-y-2 pl-5">
        <li>{t("b1")}</li>
        <li>{t("b2")}</li>
        <li>{t("b3")}</li>
      </ul>
      <h2 className="pt-4 text-xl font-bold text-ink">{t("howTitle")}</h2>
      <ol className="list-decimal space-y-2 pl-5">
        <li>{t("s1")}</li>
        <li>{t("s2")}</li>
        <li>{t("s3")}</li>
      </ol>
      <h2 className="pt-4 text-xl font-bold text-ink">{t("pricingTitle")}</h2>
      <div className="grid gap-3 sm:grid-cols-3">
        {PRICING_PLANS.map((plan) => (
          <div key={plan.id} className="rounded-[16px] bg-canvas p-4 text-ink">
            <p className="font-semibold">{t(`plans.${plan.id}`)}</p>
            <p className="mt-2 text-lg font-bold tabular-nums">
              {formatPrice(plan.priceKzt)}
            </p>
          </div>
        ))}
      </div>
      <Link href="/post" className="inline-flex pt-2">
        <Button>{t("cta")}</Button>
      </Link>
    </StaticShell>
  );
}
