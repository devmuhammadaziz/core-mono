import { getTranslations, setRequestLocale } from "next-intl/server";
import { StaticShell } from "@/components/static/StaticShell";

type Props = { params: Promise<{ locale: string }> };

export default async function HowItWorksPage({ params }: Props) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations("how");

  return (
    <StaticShell title={t("title")}>
      {[1, 2, 3, 4].map((n) => (
        <div key={n} className="rounded-[16px] bg-canvas p-4">
          <p className="font-bold text-ink">
            {n}. {t(`s${n}Title`)}
          </p>
          <p className="mt-2">{t(`s${n}Body`)}</p>
        </div>
      ))}
    </StaticShell>
  );
}
