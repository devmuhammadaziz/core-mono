"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import dynamic from "next/dynamic";
import Image from "next/image";
import {
  Call,
  ExportSquare,
  Gallery,
  Location,
  MessageText1,
  Warning2,
} from "iconsax-react";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import type { DetailModel, ListingCardView } from "@/lib/listing-map";
import { Link } from "@/i18n/routing";
import { Avatar } from "@/components/ui/Avatar";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import {
  Drawer,
  DrawerBody,
  DrawerContent,
  DrawerFooter,
  DrawerHeader,
  DrawerTitle,
} from "@/components/ui/Drawer";
import { Textarea } from "@/components/ui/Textarea";
import { FavoriteButton } from "@/components/listings/FavoriteButton";
import { ClientListingCard } from "@/components/listings/ClientListingCard";
import { hasUserSession, sendSupport } from "@/lib/account-api";
import { rememberListing } from "@/lib/recent-listings";
import { BLUR_DATA_URL, SHOW_VERIFIED_BADGE, TELEGRAM_BOT_URL } from "@/lib/constants";
import {
  formatArea,
  formatFloor,
  formatPhone,
  formatPrice,
  formatRoomsLabel,
} from "@/lib/format";
import { trackEvent } from "@/lib/telemetry";

const AuthSheet = dynamic(
  () => import("@/components/auth/AuthSheet").then((mod) => mod.AuthSheet),
  { ssr: false },
);
const GalleryLightbox = dynamic(
  () => import("@/components/detail/GalleryLightbox").then((mod) => mod.GalleryLightbox),
  { ssr: false },
);

type Props = {
  listing: DetailModel;
  similar: ListingCardView[];
};

export function ListingDetailClient({ listing, similar }: Props) {
  const t = useTranslations("detail");
  const tl = useTranslations("listing");
  const [galleryOpen, setGalleryOpen] = useState(false);
  const [index, setIndex] = useState(0);
  const [expanded, setExpanded] = useState(false);
  const [mapOpen, setMapOpen] = useState(false);
  const [authOpen, setAuthOpen] = useState(false);
  const [messageOpen, setMessageOpen] = useState(false);
  const [reportOpen, setReportOpen] = useState(false);
  const [message, setMessage] = useState("");
  const [phone, setPhone] = useState<string | null>(null);
  const [pendingIntent, setPendingIntent] = useState<"phone" | "message" | null>(null);
  const galleryTriggerRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    rememberListing(listing.id);
    trackEvent("listing_view", { listingId: listing.id });
  }, [listing.id]);

  const mosaic = useMemo(() => listing.photos.slice(0, 5), [listing.photos]);

  async function onRevealPhone() {
    const signedIn = await hasUserSession();
    if (!signedIn) {
      setPendingIntent("phone");
      setAuthOpen(true);
      return;
    }
    setPhone(listing.contactPhone);
    trackEvent("phone_reveal", { listingId: listing.id });
    toast.success(t("phoneRevealed"));
  }

  async function onSendMessage() {
    if (message.trim().length < 5) return;
    const sent = await sendSupport("listing_message", message.trim());
    if (!sent) {
      toast.error(t("messageFailed"));
      return;
    }
    trackEvent("message_sent", { listingId: listing.id });
    setMessage("");
    setMessageOpen(false);
    toast.success(t("messageSent"));
  }

  async function onShare() {
    const url = window.location.href;
    if (navigator.share) {
      await navigator.share({ title: listing.title, url });
      trackEvent("share", { listingId: listing.id });
      return;
    }
    await navigator.clipboard.writeText(url);
    trackEvent("share", { listingId: listing.id });
    toast.success(t("linkCopied"));
  }

  function onTelegram() {
    trackEvent("telegram_click", { listingId: listing.id });
    window.open(
      listing.telegramUsername ? `https://t.me/${listing.telegramUsername}` : TELEGRAM_BOT_URL,
      "_blank",
      "noopener,noreferrer",
    );
  }

  async function onReport(reason: string) {
    const sent = await sendSupport(reason, `${reason}: ${listing.id}`);
    if (!sent) {
      toast.error(t("reportFailed"));
      return;
    }
    setReportOpen(false);
    toast.success(t("reportSent"));
  }

  const facts = [
    typeof listing.rooms === "number"
      ? {
          label: t("rooms"),
          value: formatRoomsLabel(listing.rooms, { studio: tl("studio"), rooms: tl("roomsShort") }),
        }
      : null,
    typeof listing.area === "number" && listing.area > 0
      ? { label: t("area"), value: formatArea(listing.area) }
      : null,
    typeof listing.floor === "number"
      ? { label: t("floor"), value: formatFloor(listing.floor, listing.floorsTotal ?? listing.floor) }
      : null,
    listing.buildingType
      ? { label: t("building"), value: t(`buildingType.${listing.buildingType}`) }
      : null,
  ].filter((fact): fact is { label: string; value: string } => fact !== null);

  function openGallery(at: number) {
    setIndex(at);
    setGalleryOpen(true);
  }

  return (
    <div className="mx-auto max-w-[1280px] space-y-8 px-4 py-6 pb-28 md:px-6 md:pb-12 xl:px-8">
      <nav className="text-sm text-muted">
        <Link href="/" className="hover:text-primary">
          Jayla
        </Link>
        {" / "}
        <Link
          href={`/listings?dealType=${listing.dealType}`}
          className="hover:text-primary"
        >
          {listing.dealType === "sale" ? t("sale") : t("rent")}
        </Link>
        {" / "}
        <span className="text-ink">{tl(`districts.${listing.district}`)}</span>
      </nav>

      <div className="relative hidden gap-2 md:grid md:grid-cols-4 md:grid-rows-2 md:overflow-hidden md:rounded-[16px]">
        <button
          ref={galleryTriggerRef}
          type="button"
          className="relative col-span-2 row-span-2 min-h-[420px] overflow-hidden"
          onClick={() => openGallery(0)}
        >
          <Image
            src={mosaic[0]!}
            alt=""
            fill
            className="object-cover"
            sizes="50vw"
            priority
            placeholder="blur"
            blurDataURL={BLUR_DATA_URL}
          />
        </button>
        {mosaic.slice(1).map((photo, i) => (
          <button
            key={photo}
            type="button"
            className="relative min-h-[200px] overflow-hidden"
            onClick={() => openGallery(i + 1)}
          >
            <Image
              src={photo}
              alt=""
              fill
              className="object-cover"
              sizes="25vw"
              placeholder="blur"
              blurDataURL={BLUR_DATA_URL}
            />
          </button>
        ))}
        <Button
          type="button"
          variant="secondary"
          size="sm"
          className="absolute bottom-4 right-4"
          onClick={() => openGallery(0)}
        >
          <Gallery size={16} color="currentColor" variant="Bold" />
          {t("showAll", { count: listing.photos.length })}
        </Button>
      </div>

      <div className="no-scrollbar flex snap-x snap-mandatory gap-2 overflow-x-auto md:hidden">
        {listing.photos.map((photo, i) => (
          <button
            key={photo}
            type="button"
            className="relative h-64 w-[88%] shrink-0 snap-center overflow-hidden rounded-[16px]"
            onClick={() => openGallery(i)}
          >
            <Image
              src={photo}
              alt=""
              fill
              className="object-cover"
              sizes="88vw"
              priority={i === 0}
              placeholder="blur"
              blurDataURL={BLUR_DATA_URL}
            />
            <span className="absolute bottom-3 right-3 rounded-full bg-ink/70 px-2.5 py-1 text-xs font-semibold text-white tabular-nums">
              {i + 1}/{listing.photos.length}
            </span>
          </button>
        ))}
      </div>

      <div className="grid gap-8 lg:grid-cols-[1.7fr_1fr]">
        <div className="space-y-8">
          <div className="space-y-3">
            <div className="flex flex-wrap items-center gap-2">
              {SHOW_VERIFIED_BADGE && listing.verified ? (
                <Badge verified>{tl("verified")}</Badge>
              ) : null}
              {listing.isNew ? <Badge variant="new">{tl("newToday")}</Badge> : null}
            </div>
            <h1 className="text-balance text-[22px] font-bold leading-7 tracking-[-0.02em] text-ink md:text-[28px] md:leading-[34px]">
              {listing.title}
            </h1>
            <p className="flex items-center gap-1 text-muted">
              <Location size={16} color="currentColor" variant="Bold" />
              {tl(`districts.${listing.district}`)}, {listing.address}
              {listing.complex ? `, ${listing.complex}` : ""}
            </p>
          </div>

          {facts.length > 0 ? (
          <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
            {facts.map((fact) => (
              <div key={fact.label} className="rounded-[16px] bg-canvas p-4">
                <p className="whitespace-nowrap text-sm font-bold text-ink">{fact.value}</p>
                <p className="text-xs text-muted">{fact.label}</p>
              </div>
            ))}
          </div>
          ) : null}

          {listing.description ? (
            <section className="space-y-3">
              <h2 className="text-xl font-bold text-ink">{t("description")}</h2>
              <p
                className={`whitespace-pre-line text-sm leading-6 text-muted ${expanded ? "" : "line-clamp-6"}`}
              >
                {listing.description}
              </p>
              <Button type="button" variant="ghost" size="sm" onClick={() => setExpanded((v) => !v)}>
                {expanded ? t("readLess") : t("readMore")}
              </Button>
            </section>
          ) : null}

          {listing.amenities.length > 0 ? (
            <section className="space-y-3">
              <h2 className="text-xl font-bold text-ink">{t("amenities")}</h2>
              <ul className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                {listing.amenities.map((key) => (
                  <li key={key} className="text-sm text-ink">
                    • {t(`amenity.${key}`)}
                  </li>
                ))}
              </ul>
            </section>
          ) : null}

          {listing.yearBuilt ||
          listing.ceilingHeight ||
          listing.condition ||
          listing.furnished ||
          listing.minTermMonths ||
          listing.availableFrom ||
          listing.utilitiesIncluded !== undefined ? (
          <section className="space-y-3">
            <h2 className="text-xl font-bold text-ink">{t("details")}</h2>
            <dl className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              {listing.yearBuilt ? <DetailRow label={t("yearBuilt")} value={String(listing.yearBuilt)} /> : null}
              {listing.ceilingHeight ? (
                <DetailRow label={t("ceiling")} value={`${listing.ceilingHeight}\u00a0м`} />
              ) : null}
              {listing.condition ? (
                <DetailRow label={t("condition.label")} value={t(`condition.${listing.condition}`)} />
              ) : null}
              {listing.furnished ? (
                <DetailRow label={t("furnished.label")} value={t(`furnished.${listing.furnished}`)} />
              ) : null}
              {listing.minTermMonths ? (
                <DetailRow label={t("minTerm")} value={`${listing.minTermMonths}\u00a0${t("months")}`} />
              ) : null}
              {listing.availableFrom ? (
                <DetailRow label={t("availableFrom")} value={listing.availableFrom} />
              ) : null}
              {listing.utilitiesIncluded !== undefined ? (
                <DetailRow label={t("utilities")} value={listing.utilitiesIncluded ? t("yes") : t("no")} />
              ) : null}
            </dl>
          </section>
          ) : null}

          <section className="space-y-3">
            <h2 className="text-xl font-bold text-ink">{t("location")}</h2>
            {!mapOpen ? (
              <Button type="button" variant="secondary" onClick={() => setMapOpen(true)}>
                {t("showMap")}
              </Button>
            ) : (
              <iframe
                title={t("map")}
                className="h-72 w-full rounded-[16px] border-0"
                src={`https://www.openstreetmap.org/export/embed.html?bbox=${listing.lng - 0.02}%2C${listing.lat - 0.01}%2C${listing.lng + 0.02}%2C${listing.lat + 0.01}&layer=mapnik&marker=${listing.lat}%2C${listing.lng}`}
                loading="lazy"
              />
            )}
          </section>

          {similar.length > 0 ? (
          <section className="space-y-4">
            <h2 className="text-xl font-bold text-ink">{t("similar")}</h2>
            <div className="no-scrollbar flex gap-4 overflow-x-auto md:grid md:grid-cols-2 md:overflow-visible lg:grid-cols-4">
              {similar.map((item) => (
                <ClientListingCard
                  key={item.id}
                  listing={item}
                  className="w-[78%] shrink-0 md:w-auto"
                />
              ))}
            </div>
          </section>
          ) : null}
        </div>

        <aside className="hidden lg:block">
          <div className="sticky top-24 space-y-4 rounded-[20px] bg-surface p-5 shadow-[var(--shadow-float)]">
            <p className="text-3xl font-bold tabular-nums text-ink">
              {formatPrice(listing.price)}
              {listing.dealType === "rent" ? (
                <span className="ml-1 text-base font-medium text-muted">{tl("perMonth")}</span>
              ) : null}
            </p>
            {listing.dealType === "rent" && listing.deposit > 0 ? (
              <p className="text-sm text-muted">
                {t("deposit")}: {formatPrice(listing.deposit)}
              </p>
            ) : (
              <p className="text-sm font-semibold text-primary">
                {listing.dealType === "sale" ? t("sale") : t("rent")}
              </p>
            )}
            {phone ? (
              <p className="rounded-[12px] bg-canvas px-3 py-3 text-lg font-semibold text-ink">
                {formatPhone(phone)}
              </p>
            ) : (
              <Button type="button" className="w-full" onClick={() => void onRevealPhone()}>
                <Call size={20} color="currentColor" variant="Bold" />
                {t("showPhone")}
              </Button>
            )}
            <Button
              type="button"
              variant="secondary"
              className="w-full"
              onClick={onTelegram}
            >
              {t("writeTelegram")}
            </Button>
            <Button
              type="button"
              variant="ghost"
              className="w-full"
              onClick={() => setMessageOpen(true)}
            >
              <MessageText1 size={20} color="currentColor" />
              {t("sendMessage")}
            </Button>
            <div className="flex gap-2">
              <Button
                type="button"
                variant="secondary"
                className="flex-1"
                onClick={() => void onShare()}
              >
                <ExportSquare size={16} color="currentColor" />
                {t("share")}
              </Button>
              <FavoriteButton listingId={listing.id} />
              <button
                type="button"
                className="inline-flex size-11 items-center justify-center rounded-[12px] border border-border text-muted hover:bg-canvas"
                aria-label={t("report")}
                onClick={() => setReportOpen(true)}
              >
                <Warning2 size={20} color="currentColor" />
              </button>
            </div>
            <div className="flex items-center gap-3 border-t border-border pt-4">
              <Avatar name={listing.ownerName || t("owner")} size={48} />
              <div>
                <p className="font-semibold text-ink">{listing.ownerName || t("owner")}</p>
                <p className="text-xs text-muted">{t("owner")}</p>
              </div>
            </div>
          </div>
        </aside>
      </div>

      <div className="fixed inset-x-0 bottom-0 z-30 border-t border-border bg-surface p-3 md:hidden">
        <div className="mx-auto flex max-w-lg items-center gap-3">
          <div className="min-w-0 flex-1">
            <p className="truncate text-lg font-bold tabular-nums text-ink">
              {formatPrice(listing.price)}
            </p>
          </div>
          <Button type="button" onClick={() => void onRevealPhone()}>
            {t("showPhone")}
          </Button>
        </div>
      </div>

      <GalleryLightbox
        open={galleryOpen}
        onOpenChange={setGalleryOpen}
        photos={listing.photos}
        index={index}
        onIndexChange={setIndex}
        listingId={listing.id}
        title={listing.title}
        onShare={onShare}
        triggerRef={galleryTriggerRef}
      />

      <Drawer open={messageOpen} onOpenChange={setMessageOpen}>
        <DrawerContent title={t("sendMessage")}>
          <DrawerHeader>
            <DrawerTitle>{t("sendMessage")}</DrawerTitle>
          </DrawerHeader>
          <DrawerBody>
            <Textarea
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              placeholder={t("messagePlaceholder")}
              maxLength={500}
            />
          </DrawerBody>
          <DrawerFooter>
            <Button type="button" className="w-full" onClick={() => void onSendMessage()}>
              {t("send")}
            </Button>
          </DrawerFooter>
        </DrawerContent>
      </Drawer>

      <Drawer open={reportOpen} onOpenChange={setReportOpen}>
        <DrawerContent title={t("report")}>
          <DrawerHeader>
            <DrawerTitle>{t("report")}</DrawerTitle>
          </DrawerHeader>
          <DrawerBody>
            <div className="space-y-2 pb-4">
              {(["spam", "wrong_price", "wrong_photos", "scam", "other"] as const).map(
                (reason) => (
                  <Button
                    key={reason}
                    type="button"
                    variant="secondary"
                    className="w-full justify-start"
                    onClick={() => void onReport(reason)}
                  >
                    {t(`reportReasons.${reason}`)}
                  </Button>
                )
              )}
            </div>
          </DrawerBody>
        </DrawerContent>
      </Drawer>

      <AuthSheet
        open={authOpen}
        onOpenChange={setAuthOpen}
        intent="contact"
        onSuccess={() => {
          if (pendingIntent === "phone") void onRevealPhone();
          if (pendingIntent === "message") setMessageOpen(true);
          setPendingIntent(null);
        }}
      />
    </div>
  );
}

function DetailRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-center justify-between gap-3 rounded-[12px] bg-canvas px-3 py-3 text-sm">
      <dt className="text-muted">{label}</dt>
      <dd className="whitespace-nowrap font-semibold text-ink">{value}</dd>
    </div>
  );
}
