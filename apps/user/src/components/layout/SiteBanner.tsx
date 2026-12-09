"use client";

import { useState } from "react";
import { CloseCircle, Danger, InfoCircle, Warning2 } from "iconsax-react";
import { useTranslations } from "next-intl";
import type { BannerLevel } from "@core/shared-types";
import { cn } from "@/lib/cn";
import {
  BANNER_DISMISS_COOKIE,
  dismissedBannerIds,
  type SiteNotice,
} from "@/lib/public-config";

const LEVEL_CLASS: Record<BannerLevel, string> = {
  info: "bg-primary-soft text-ink",
  warning: "bg-hero-navy text-white",
  critical: "bg-ink text-white",
};

const ICON_CLASS: Record<BannerLevel, string> = {
  info: "text-primary",
  warning: "text-white",
  critical: "text-danger",
};

function Icon({ level }: { level: BannerLevel }) {
  const className = cn("inline-flex shrink-0", ICON_CLASS[level]);
  if (level === "warning") {
    return (
      <span className={className}>
        <Warning2 size={20} color="currentColor" variant="Bold" aria-hidden />
      </span>
    );
  }
  if (level === "critical") {
    return (
      <span className={className}>
        <Danger size={20} color="currentColor" variant="Bold" aria-hidden />
      </span>
    );
  }
  return (
    <span className={className}>
      <InfoCircle size={20} color="currentColor" variant="Linear" aria-hidden />
    </span>
  );
}

function rememberDismissed(id: string): void {
  const ids = dismissedBannerIds(readCookie(BANNER_DISMISS_COOKIE));
  ids.add(id);
  const value = [...ids].slice(-16).join(".");
  const secure = window.location.protocol === "https:" ? "; Secure" : "";
  document.cookie = `${BANNER_DISMISS_COOKIE}=${value}; Path=/; SameSite=Lax; Max-Age=2592000${secure}`;
}

function readCookie(name: string): string | undefined {
  const prefix = `${name}=`;
  for (const part of document.cookie.split(";")) {
    const trimmed = part.trim();
    if (trimmed.startsWith(prefix)) return decodeURIComponent(trimmed.slice(prefix.length));
  }
  return undefined;
}

export function SiteBanner({ notices }: { notices: SiteNotice[] }) {
  const t = useTranslations("banner");
  const [hidden, setHidden] = useState<ReadonlySet<string>>(() => new Set());
  const visible = notices.filter((notice) => !hidden.has(notice.id));
  if (visible.length === 0) return null;

  return (
    <div>
      {visible.map((notice) => (
        <div key={notice.id} role={notice.level === "info" ? "status" : "alert"} className={LEVEL_CLASS[notice.level]}>
          <div className="mx-auto flex max-w-[1280px] items-center gap-3 px-4 py-2 md:px-6 xl:px-8">
            <Icon level={notice.level} />
            <p className="min-w-0 flex-1 text-sm font-medium leading-5">
              <span className="sr-only">
                {notice.level === "warning" ? t("warning") : notice.level === "critical" ? t("critical") : t("info")}
                .{" "}
              </span>
              {notice.text}
            </p>
            <button
              type="button"
              className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xl"
              aria-label={t("dismiss")}
              onClick={() => {
                rememberDismissed(notice.id);
                setHidden((current) => new Set(current).add(notice.id));
              }}
            >
              <CloseCircle size={20} color="currentColor" variant="Linear" aria-hidden />
            </button>
          </div>
        </div>
      ))}
    </div>
  );
}
