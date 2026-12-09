import { getTranslations, setRequestLocale } from "next-intl/server";
import { StaticShell } from "@/components/static/StaticShell";

type Props = { params: Promise<{ locale: string }> };

export default async function AboutPage({ params }: Props) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations("about");
  return (
    <StaticShell title={t("title")}>
      <p>{t("p1")}</p>
      <p>{t("p2")}</p>
      <p>{t("p3")}</p>
    </StaticShell>
  );
}
