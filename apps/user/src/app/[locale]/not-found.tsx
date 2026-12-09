import { SearchStatus } from "iconsax-react";
import { getTranslations } from "next-intl/server";
import { Link } from "@/i18n/routing";

export default async function NotFoundPage() {
  const t = await getTranslations("errors");

  return (
    <div className="flex flex-col items-center justify-center gap-4 px-4 py-20 text-center">
      <div className="flex h-14 w-14 items-center justify-center rounded-full bg-primary-soft text-primary">
        <SearchStatus size={24} color="currentColor" variant="Bold" aria-hidden />
      </div>
      <div className="max-w-sm space-y-2">
        <h1 className="text-[22px] font-bold tracking-[-0.02em] text-ink">
          {t("notFoundTitle")}
        </h1>
        <p className="text-sm text-muted">{t("notFoundBody")}</p>
      </div>
      <Link
        href="/"
        className="inline-flex h-12 items-center justify-center rounded-[12px] bg-primary px-5 text-base font-semibold text-white hover:bg-primary-hover"
      >
        {t("goHome")}
      </Link>
    </div>
  );
}
