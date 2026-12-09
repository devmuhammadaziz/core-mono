"use client";

import { ArrowDown2 } from "iconsax-react";
import { useLocale, useTranslations } from "next-intl";
import { usePathname, useRouter } from "@/i18n/routing";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuTrigger,
} from "@/components/ui/DropdownMenu";
import { LOCALES, LOCALE_LABELS, type AppLocale } from "@/lib/constants";

export function LocaleSwitcher() {
  const t = useTranslations("locale");
  const locale = useLocale() as AppLocale;
  const pathname = usePathname();
  const router = useRouter();

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button
          type="button"
          className="inline-flex h-10 items-center gap-1 rounded-[12px] px-2 text-sm font-semibold uppercase text-ink hover:bg-canvas"
          aria-label={t("label")}
        >
          {locale}
          <ArrowDown2 size={16} color="currentColor" aria-hidden />
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="min-w-[180px]">
        <DropdownMenuRadioGroup
          value={locale}
          onValueChange={(code) => {
            const qs =
              typeof window !== "undefined" ? window.location.search : "";
            router.replace(`${pathname}${qs}`, { locale: code as AppLocale });
          }}
        >
          {LOCALES.map((code) => (
            <DropdownMenuRadioItem key={code} value={code}>
              {LOCALE_LABELS[code]}
            </DropdownMenuRadioItem>
          ))}
        </DropdownMenuRadioGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
