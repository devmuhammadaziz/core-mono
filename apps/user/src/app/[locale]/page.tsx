import { ArrowRight2 } from "iconsax-react";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { Link } from "@/i18n/routing";
import { HomeHero } from "@/components/home/HomeHero";
import { CategoryRail } from "@/components/home/CategoryRail";
import { PopularDistricts } from "@/components/home/PopularDistricts";
import { WhyJayla } from "@/components/home/WhyJayla";
import { TelegramBand } from "@/components/home/TelegramBand";
import { LandlordBanner } from "@/components/home/LandlordBanner";
import { RecentlyViewed } from "@/components/home/RecentlyViewed";
import { ListingGrid } from "@/components/listings/ListingGrid";
import { getFreshListings, getPopularDistricts } from "@/lib/data-access";

type HomePageProps = {
  params: Promise<{ locale: string }>;
};

export const revalidate = 60;

export default async function HomePage({ params }: HomePageProps) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations("home");
  const [fresh, districts] = await Promise.all([
    getFreshListings(8),
    getPopularDistricts(),
  ]);

  return (
    <>
      <HomeHero />
      <CategoryRail />
      <section className="bg-surface py-14 md:py-[88px]">
        <div className="mx-auto max-w-[1280px] space-y-6 px-4 md:px-6 xl:px-8">
          <div className="flex items-end justify-between gap-4">
            <h2 className="text-[22px] font-bold tracking-[-0.02em] text-ink md:text-[28px]">
              {t("fresh")}
            </h2>
            <Link
              href="/listings"
              className="inline-flex items-center gap-1 text-sm font-semibold text-ink hover:text-primary"
            >
              {t("viewAll")}
              <ArrowRight2 size={16} color="currentColor" variant="Linear" aria-hidden />
            </Link>
          </div>
          <ListingGrid listings={fresh} railOnMobile />
        </div>
      </section>
      <PopularDistricts districts={districts} />
      <RecentlyViewed />
      <WhyJayla />
      <TelegramBand />
      <LandlordBanner />
    </>
  );
}
