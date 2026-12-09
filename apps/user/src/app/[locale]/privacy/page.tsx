import { getTranslations, setRequestLocale } from "next-intl/server";
import { StaticShell } from "@/components/static/StaticShell";

type Props = { params: Promise<{ locale: string }> };

export default async function PrivacyPage({ params }: Props) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations("privacy");
  return (
    <StaticShell title={t("title")}>
      {[1, 2, 3, 4, 5].map((n) => (
        <div key={n}>
          <h2 className="font-bold text-ink">{t(`h${n}`)}</h2>
          <p className="mt-2">{t(`p${n}`)}</p>
        </div>
      ))}
    </StaticShell>
  );
}
