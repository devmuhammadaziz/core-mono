import Image from "next/image";
import { getTranslations } from "next-intl/server";
import { SearchBar } from "./SearchBar";
import { QuickFilterChips } from "./QuickFilterChips";
import { getHeroPhoto } from "@/lib/data-access";
import { BLUR_DATA_URL } from "@/lib/constants";

export async function HomeHero() {
  const t = await getTranslations("home");
  const hero = getHeroPhoto();

  return (
    <section className="bg-surface pb-8 pt-4 md:pb-12">
      <div className="mx-auto max-w-[1280px] px-4 md:px-6 xl:px-8">
        <div className="relative isolate">
          <div className="relative h-[520px] overflow-hidden rounded-[24px] md:h-[560px]">
            <Image
              src={hero}
              alt=""
              fill
              priority
              sizes="(max-width: 1280px) 100vw, 1280px"
              className="object-cover"
              placeholder="blur"
              blurDataURL={BLUR_DATA_URL}
            />
            <div className="absolute inset-0 bg-gradient-to-b from-hero-navy/70 to-hero-navy/40" />
            <div className="absolute inset-x-0 bottom-0 z-10 space-y-4 p-5 pb-24 md:max-w-3xl md:p-10 md:pb-28">
              <span className="inline-flex rounded-full bg-white/15 px-3 py-1 text-xs font-semibold text-white backdrop-blur-sm">
                {t("eyebrow")}
              </span>
              <h1 className="text-balance text-[34px] font-extrabold leading-[40px] tracking-[-0.03em] text-white md:text-[48px] md:leading-[56px]">
                {t("headline")}
              </h1>
              <p className="max-w-xl text-base text-white/80 md:text-lg">{t("subtitle")}</p>
            </div>
          </div>
          <div className="relative z-20 mx-4 -mt-10 md:mx-10 md:-mt-12">
            <SearchBar />
          </div>
        </div>
        <div className="pt-8 md:pt-10">
          <QuickFilterChips />
        </div>
      </div>
    </section>
  );
}
