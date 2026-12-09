import { getTranslations } from "next-intl/server";
import { Link } from "@/i18n/routing";

export async function LandlordBanner() {
  const t = await getTranslations("home.landlord");

  return (
    <section className="bg-canvas py-14 md:py-[88px]">
      <div className="mx-auto max-w-[1280px] px-4 md:px-6 xl:px-8">
        <div className="flex flex-col items-start justify-between gap-6 rounded-[24px] bg-primary p-6 md:flex-row md:items-center md:p-10">
          <div className="space-y-2">
            <h2 className="text-[22px] font-bold tracking-[-0.02em] text-white md:text-[28px]">
              {t("title")}
            </h2>
            <p className="text-sm text-white/80">{t("body")}</p>
          </div>
          <Link
            href="/post"
            className="inline-flex h-12 items-center justify-center rounded-[12px] bg-white px-5 text-base font-semibold text-primary transition-opacity duration-200 hover:opacity-90"
          >
            {t("cta")}
          </Link>
        </div>
      </div>
    </section>
  );
}
