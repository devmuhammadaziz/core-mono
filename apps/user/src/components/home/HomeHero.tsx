import { getTranslations } from "next-intl/server";
import type { CityId, DealType } from "@core/shared-types";
import { HomeHeroSearch } from "./HomeHeroSearch";
import { QuickFilterChips } from "./QuickFilterChips";
import { HeroSlideshow } from "./HeroSlideshow";

type HomeHeroProps = {
  total: number;
  cityCounts?: Partial<Record<CityId, number>>;
  dealCounts?: Partial<Record<DealType, number>>;
};

export async function HomeHero({ total, cityCounts, dealCounts }: HomeHeroProps) {
  const t = await getTranslations("home");
  const countLabel = new Intl.NumberFormat("ru-KZ").format(total).replace(/\s/g, "\u00a0");

  return (
    <section className="bg-surface pb-8 pt-4 md:pb-12">
      <div className="mx-auto max-w-[1280px] px-4 md:px-6 xl:px-8">
        <div className="relative isolate">
          <div className="relative h-[520px] overflow-hidden rounded-[24px] md:h-[560px]">
            <HeroSlideshow />
            <div className="absolute inset-0 z-[1] bg-gradient-to-b from-hero-navy/70 to-hero-navy/40" />
            <div className="absolute inset-x-0 bottom-0 z-10 space-y-4 p-5 pb-24 md:max-w-3xl md:p-10 md:pb-28">
              <span className="inline-flex rounded-full bg-white/15 px-3 py-1 text-xs font-semibold text-white backdrop-blur-sm">
                {t("eyebrow", { count: countLabel })}
              </span>
              <h1 className="text-balance text-[34px] font-extrabold leading-[40px] tracking-[-0.03em] text-white md:text-[48px] md:leading-[56px]">
                {t("headline")}
              </h1>
              <p className="max-w-xl text-base text-white/80 md:text-lg">{t("subtitle")}</p>
            </div>
          </div>
          <div className="relative z-20 mx-4 -mt-10 md:mx-10 md:-mt-12">
            <HomeHeroSearch cityCounts={cityCounts} dealCounts={dealCounts} />
          </div>
        </div>
        <div className="pt-8 md:pt-10">
          <QuickFilterChips />
        </div>
      </div>
    </section>
  );
}
