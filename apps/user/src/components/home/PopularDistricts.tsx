import Image from "next/image";
import { getTranslations } from "next-intl/server";
import type { DistrictStat } from "@core/shared-types";
import { Link } from "@/i18n/routing";
import { BLUR_DATA_URL } from "@/lib/constants";
import { cn } from "@/lib/cn";

type PopularDistrictsProps = {
  districts: DistrictStat[];
};

export async function PopularDistricts({ districts }: PopularDistrictsProps) {
  const t = await getTranslations("home");
  const td = await getTranslations("listing.districts");
  const ordered = [...districts].sort((a, b) => b.listingCount - a.listingCount);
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
              key={item.district}
              href={`/listings?district=${item.district}`}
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
              href={`/listings?district=${featured.district}`}
              title={td(featured.district)}
              count={t("listingCount", { count: featured.listingCount })}
              photo={featured.photo}
              className="md:col-span-2 md:row-span-2 md:min-h-[420px]"
              large
            />
            {rest.slice(0, 4).map((item) => (
              <DistrictTile
                key={item.district}
                href={`/listings?district=${item.district}`}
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
        sizes={large ? "50vw" : "25vw"}
        className="object-cover transition-transform duration-200 group-hover:scale-[1.03]"
        placeholder="blur"
        blurDataURL={BLUR_DATA_URL}
      />
      <div className="absolute inset-0 bg-gradient-to-t from-hero-navy/80 via-hero-navy/20 to-transparent" />
      <div className="absolute inset-x-0 bottom-0 p-4 md:p-5">
        <p className={cn("font-bold text-white", large ? "text-2xl" : "text-lg")}>{title}</p>
        <p className="text-sm text-white/80">{count}</p>
      </div>
    </Link>
  );
}
