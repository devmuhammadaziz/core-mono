import { Home2 } from "iconsax-react";
import { getTranslations } from "next-intl/server";
import { Link } from "@/i18n/routing";

export async function Footer() {
  const t = await getTranslations("footer");

  return (
    <footer className="bg-canvas">
      <div className="mx-auto grid max-w-[1280px] gap-10 px-4 py-14 md:grid-cols-4 md:px-6 xl:px-8">
        <div className="space-y-3">
          <div className="inline-flex items-center gap-2 text-primary">
            <Home2 size={20} color="currentColor" variant="Bold" aria-hidden />
            <span className="text-lg font-extrabold tracking-[-0.03em] text-ink">Jayla</span>
          </div>
          <p className="text-sm text-muted">{t("tagline")}</p>
        </div>
        <div className="space-y-3">
          <p className="text-sm font-semibold text-ink">{t("explore")}</p>
          <ul className="space-y-2 text-sm text-muted">
            <li><Link href="/listings" className="hover:text-primary">{t("rent")}</Link></li>
            <li><Link href="/post" className="hover:text-primary">{t("post")}</Link></li>
            <li><Link href="/favorites" className="hover:text-primary">{t("favorites")}</Link></li>
            <li><Link href="/landlords" className="hover:text-primary">{t("landlords")}</Link></li>
            <li><Link href="/pricing" className="hover:text-primary">{t("pricing")}</Link></li>
          </ul>
        </div>
        <div className="space-y-3">
          <p className="text-sm font-semibold text-ink">{t("company")}</p>
          <ul className="space-y-2 text-sm text-muted">
            <li><Link href="/about" className="hover:text-primary">{t("about")}</Link></li>
            <li><Link href="/how-it-works" className="hover:text-primary">{t("how")}</Link></li>
            <li><Link href="/help" className="hover:text-primary">{t("help")}</Link></li>
            <li><Link href="/contact" className="hover:text-primary">{t("contact")}</Link></li>
          </ul>
        </div>
        <div className="space-y-3">
          <p className="text-sm font-semibold text-ink">{t("legal")}</p>
          <ul className="space-y-2 text-sm text-muted">
            <li><Link href="/terms" className="hover:text-primary">{t("terms")}</Link></li>
            <li><Link href="/privacy" className="hover:text-primary">{t("privacy")}</Link></li>
            <li><span>RU / KK / EN</span></li>
          </ul>
        </div>
      </div>
      <div className="border-t border-border px-4 py-4 text-center text-xs text-muted">
        © {new Date().getFullYear()} Jayla. {t("rights")}
      </div>
    </footer>
  );
}
