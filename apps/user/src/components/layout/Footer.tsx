import Image from "next/image";
import { getTranslations } from "next-intl/server";
import { Link } from "@/i18n/routing";

export async function Footer() {
  const t = await getTranslations("footer");

  return (
    <footer className="bg-canvas">
      <div className="mx-auto grid max-w-[1280px] gap-10 px-4 py-14 md:grid-cols-4 md:px-6 xl:px-8">
        <div className="space-y-3">
          <Link href="/" className="inline-flex shrink-0 items-center" aria-label="Jayla">
            <Image
              src="/brand/jayla-logo.png"
              alt="Jayla"
              width={256}
              height={144}
              className="h-8 w-auto max-w-none object-contain object-left"
              style={{ width: "auto" }}
            />
          </Link>
          <p className="text-sm text-muted">{t("tagline")}</p>
        </div>
        <div className="space-y-3">
          <p className="text-sm font-semibold text-ink">{t("explore")}</p>
          <ul className="space-y-2 text-sm text-muted">
            <li><Link href="/listings?dealType=sale" className="hover:text-primary">{t("sale")}</Link></li>
            <li><Link href="/listings?dealType=rent" className="hover:text-primary">{t("rent")}</Link></li>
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
