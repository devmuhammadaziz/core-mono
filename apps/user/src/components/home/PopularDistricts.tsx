import Image from "next/image";
import { getTranslations } from "next-intl/server";
import type { CityStat, DistrictStat } from "@core/shared-types";
import { Link } from "@/i18n/routing";
import { BLUR_DATA_URL } from "@/lib/constants";
import { cn } from "@/lib/cn";

type PopularDistrictsProps = {
  districts?: DistrictStat[];
  cities?: CityStat[];
};

export async function PopularDistricts({ districts, cities }: PopularDistrictsProps) {
  const t = await getTranslations("home");
  const td = await getTranslations("listing.districts");
  const tc = await getTranslations("listing.cities");

  if (cities && cities.length > 0) {
    const ordered = [...cities].sort((a, b) => b.listingCount - a.listingCount);
    const [featured, ...rest] = ordered;
    return (
      <section className="bg-canvas py-14 md:py-[88px]">
        <div className="mx-auto max-w-[1280px] space-y-6 px-4 md:px-6 xl:px-8">
          <h2 className="text-[22px] font-bold tracking-[-0.02em] text-ink md:text-[28px]">
            {t("popularCities")}
          </h2>
          <div className="hide-scrollbar flex snap-x snap-mandatory gap-4 overflow-x-auto md:hidden">
            {ordered.map((item) => (
              <DistrictTile
                key={item.city}
                href={`/listings?city=${item.city}`}
                title={tc(item.city)}
                count={t("listingCount", { count: item.listingCount })}
                photo={item.photo}
                className="h-56 w-[78%] shrink-0 snap-start"
              />
            ))}
          </div>
          {featured ? (
            <div className="hidden gap-4 md:grid md:grid-cols-4 md:grid-rows-2 md:gap-6">
              <DistrictTile
                href={`/listings?city=${featured.city}`}
                title={tc(featured.city)}
                count={t("listingCount", { count: featured.listingCount })}
                photo={featured.photo}
                className="md:col-span-2 md:row-span-2 md:min-h-[420px]"
                large
              />
              {rest.slice(0, 4).map((item) => (
                <DistrictTile
                  key={item.city}
                  href={`/listings?city=${item.city}`}
                  title={tc(item.city)}
                  count={t("listingCount", { count: item.listingCount })}
                  photo={item.photo}
                  className="min-h-[200px]"
                />
              ))}
            </div>
          ) : null}
        </div>
      </section>
    );
  }

  const ordered = [...(districts ?? [])].sort((a, b) => b.listingCount - a.listingCount);
  const [featured, ...rest] = ordered;

  return (
    <section className="bg-canvas py-14 md:py-[88px]">
      <div className="mx-auto max-w-[1280px] space-y-6 px-4 md:px-6 xl:px-8">
        <h2 className="text-[22px] font-bold tracking-[-0.02em] text-ink md:text-[28px]">
          {t("popularDistricts")}
        </h2>
        <div className="hide-scrollbar flex snap-x snap-mandatory gap-4 overflow-x-auto md:hidden">
          {ordered.map((item) => (
            <DistrictTile
              key={`${item.city}-${item.district}`}
              href={`/listings?city=${item.city}&district=${item.district}`}
              title={td(item.district)}
              count={t("listingCount", { count: item.listingCount })}
              photo={item.photo}
              className="h-56 w-[78%] shrink-0 snap-start"
            />
          ))}
        </div>
        {featured ? (
          <div className="hidden gap-4 md:grid md:grid-cols-4 md:grid-rows-2 md:gap-6">
            <DistrictTile
              href={`/listings?city=${featured.city}&district=${featured.district}`}
              title={td(featured.district)}
              count={t("listingCount", { count: featured.listingCount })}
              photo={featured.photo}
              className="md:col-span-2 md:row-span-2 md:min-h-[420px]"
              large
            />
            {rest.slice(0, 4).map((item) => (
              <DistrictTile
                key={`${item.city}-${item.district}`}
                href={`/listings?city=${item.city}&district=${item.district}`}
                title={td(item.district)}
                count={t("listingCount", { count: item.listingCount })}
                photo={item.photo}
                className="min-h-[200px]"
              />
            ))}
          </div>
        ) : null}
      </div>
    </section>
  );
}

function DistrictTile({
  href,
  title,
  count,
  photo,
  className,
  large,
}: {
  href: string;
  title: string;
  count: string;
  photo: string;
  className?: string;
  large?: boolean;
}) {
  return (
    <Link href={href} className={cn("group relative block overflow-hidden rounded-[20px] bg-hero-navy", className)}>
      <Image
        src={photo}
        alt=""
        fill
        sizes={large ? "(min-width: 768px) 50vw, 80vw" : "(min-width: 768px) 25vw, 80vw"}
        placeholder="blur"
        blurDataURL={BLUR_DATA_URL}
        className="object-cover transition-transform duration-200 ease-[cubic-bezier(0.16,1,0.3,1)] group-hover:scale-[1.03]"
      />
      <div className="absolute inset-0 bg-gradient-to-t from-ink/80 via-ink/20 to-transparent" />
      <div className="absolute inset-x-0 bottom-0 space-y-1 p-4 md:p-5">
        <p className="text-base font-bold text-white md:text-lg">{title}</p>
        <p className="text-sm text-white/80">{count}</p>
      </div>
    </Link>
  );
}
