import { Call, Notification, TickCircle } from "iconsax-react";
import { getTranslations } from "next-intl/server";
import { SHOW_VERIFIED_BADGE } from "@/lib/constants";

export async function WhyJayla() {
  const t = await getTranslations("home.why");

  const items = [
    SHOW_VERIFIED_BADGE
      ? { icon: TickCircle, title: t("verifiedTitle"), body: t("verifiedBody") }
      : { icon: TickCircle, title: t("clearTitle"), body: t("clearBody") },
    { icon: Call, title: t("contactTitle"), body: t("contactBody") },
    { icon: Notification, title: t("alertsTitle"), body: t("alertsBody") },
  ] as const;

  return (
    <section className="bg-surface py-14 md:py-[88px]">
      <div className="mx-auto max-w-[1280px] space-y-8 px-4 md:px-6 xl:px-8">
        <h2 className="text-[22px] font-bold tracking-[-0.02em] text-ink md:text-[28px]">
          {t("title")}
        </h2>
        <div className="grid gap-8 md:grid-cols-3">
          {items.map((item) => {
            const Icon = item.icon;
            return (
              <div key={item.title} className="space-y-3">
                <div className="flex h-12 w-12 items-center justify-center rounded-[16px] bg-primary-soft text-primary">
                  <Icon size={24} color="currentColor" variant="Bold" aria-hidden />
                </div>
                <h3 className="text-lg font-bold tracking-[-0.02em] text-ink">
                  {item.title}
                </h3>
                <p className="text-sm leading-6 text-muted">{item.body}</p>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
