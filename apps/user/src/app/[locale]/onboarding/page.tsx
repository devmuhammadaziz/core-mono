import { getTranslations, setRequestLocale } from "next-intl/server";
import { OnboardingForm } from "@/components/onboarding/OnboardingForm";

type PageProps = {
  params: Promise<{ locale: string }>;
};

export async function generateMetadata({ params }: PageProps) {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "onboarding" });
  return { title: t("title") };
}

export default async function OnboardingPage({ params }: PageProps) {
  const { locale } = await params;
  setRequestLocale(locale);

  return (
    <div className="bg-canvas">
      <div className="mx-auto max-w-[560px] px-4 py-10 md:px-6 md:py-16">
        <OnboardingForm />
      </div>
    </div>
  );
}
