import { getTranslations, setRequestLocale } from "next-intl/server";
import { DashboardShell, type DashboardTab } from "@/components/dashboard/DashboardShell";

type PageProps = {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{ tab?: string }>;
};

function tabFrom(value: string | undefined): DashboardTab {
  if (value === "listings" || value === "favorites" || value === "settings") return value;
  return "overview";
}

export async function generateMetadata({ params }: PageProps) {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "dashboard" });
  return { title: t("title") };
}

export default async function DashboardPage({ params, searchParams }: PageProps) {
  const { locale } = await params;
  const { tab } = await searchParams;
  setRequestLocale(locale);

  return (
    <div className="bg-canvas">
      <div className="mx-auto max-w-[960px] px-4 py-8 md:px-6 md:py-12">
        <DashboardShell tab={tabFrom(tab)} />
      </div>
    </div>
  );
}
