"use client";

import { useCallback, useEffect, useRef } from "react";
import Image from "next/image";
import useEmblaCarousel from "embla-carousel-react";
import {
  ArrowLeft2,
  ArrowRight2,
  CloseCircle,
  ExportSquare,
} from "iconsax-react";
import * as Dialog from "@radix-ui/react-dialog";
import { useTranslations } from "next-intl";
import { VisuallyHidden } from "@/components/ui/VisuallyHidden";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/Tooltip";
import { FavoriteButton } from "@/components/listings/FavoriteButton";
import { BLUR_DATA_URL } from "@/lib/constants";
import { cn } from "@/lib/cn";

type Props = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  photos: string[];
  index: number;
  onIndexChange: (index: number) => void;
  listingId: string;
  title: string;
  onShare: () => void;
  triggerRef?: React.RefObject<HTMLElement | null>;
};

export function GalleryLightbox({
  open,
  onOpenChange,
  photos,
  index,
  onIndexChange,
  listingId,
  title,
  onShare,
  triggerRef,
}: Props) {
  const t = useTranslations("detail");
  const [emblaRef, emblaApi] = useEmblaCarousel({ startIndex: index, loop: true });
  const thumbsRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!emblaApi) return;
    emblaApi.scrollTo(index, true);
  }, [emblaApi, index, open]);

  useEffect(() => {
    if (!emblaApi) return;
    const onSelect = () => onIndexChange(emblaApi.selectedScrollSnap());
    emblaApi.on("select", onSelect);
    return () => {
      emblaApi.off("select", onSelect);
    };
  }, [emblaApi, onIndexChange]);

  useEffect(() => {
    const el = thumbsRef.current?.children[index] as HTMLElement | undefined;
    el?.scrollIntoView({ behavior: "smooth", inline: "center", block: "nearest" });
  }, [index]);

  const close = useCallback(() => {
    onOpenChange(false);
    queueMicrotask(() => triggerRef?.current?.focus());
  }, [onOpenChange, triggerRef]);

  const goPrev = useCallback(() => {
    if (photos.length < 2) return;
    const next = (index - 1 + photos.length) % photos.length;
    onIndexChange(next);
    emblaApi?.scrollTo(next);
  }, [emblaApi, index, onIndexChange, photos.length]);

  const goNext = useCallback(() => {
    if (photos.length < 2) return;
    const next = (index + 1) % photos.length;
    onIndexChange(next);
    emblaApi?.scrollTo(next);
  }, [emblaApi, index, onIndexChange, photos.length]);

  useEffect(() => {
    if (!open || photos.length < 2) return;
    function onKey(event: KeyboardEvent) {
      if (event.key === "ArrowLeft") {
        event.preventDefault();
        goPrev();
        return;
      }
      if (event.key === "ArrowRight") {
        event.preventDefault();
        goNext();
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [goNext, goPrev, open, photos.length]);

  const preload = [photos[index], photos[(index + 1) % photos.length], photos[(index - 1 + photos.length) % photos.length]];

  return (
    <Dialog.Root
      open={open}
      onOpenChange={(next) => {
        if (!next) close();
        else onOpenChange(true);
      }}
    >
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-[70] bg-ink/95" />
        <Dialog.Content className="fixed inset-0 z-[70] flex flex-col outline-none">
          <VisuallyHidden>
            <Dialog.Title>{title}</Dialog.Title>
            <Dialog.Description>{t("galleryDescription")}</Dialog.Description>
          </VisuallyHidden>

          <div className="flex items-center justify-between px-4 py-3 text-white">
            <p className="text-sm font-semibold tabular-nums">
              {index + 1} / {photos.length}
            </p>
            <div className="flex items-center gap-1">
              <Tooltip>
                <TooltipTrigger asChild>
                  <button
                    type="button"
                    className="inline-flex size-11 items-center justify-center rounded-full hover:bg-white/10"
                    aria-label={t("share")}
                    onClick={() => void onShare()}
                  >
                    <ExportSquare size={22} color="currentColor" />
                  </button>
                </TooltipTrigger>
                <TooltipContent>{t("share")}</TooltipContent>
              </Tooltip>
              <div className="inline-flex size-11 items-center justify-center [&_button]:border-0 [&_button]:bg-transparent [&_button]:text-white">
                <FavoriteButton listingId={listingId} />
              </div>
              <Tooltip>
                <TooltipTrigger asChild>
                  <button
                    type="button"
                    className="inline-flex size-11 items-center justify-center rounded-full hover:bg-white/10"
                    aria-label={t("close")}
                    onClick={close}
                  >
                    <CloseCircle size={24} color="currentColor" />
                  </button>
                </TooltipTrigger>
                <TooltipContent>{t("close")}</TooltipContent>
              </Tooltip>
            </div>
          </div>

          <div className="relative flex min-h-0 flex-1 items-center">
            <button
              type="button"
              className="absolute left-3 z-10 hidden size-12 items-center justify-center rounded-full bg-white/10 text-white backdrop-blur hover:bg-white/20 md:inline-flex"
              aria-label={t("prev")}
              onClick={goPrev}
            >
              <ArrowLeft2 size={24} color="currentColor" />
            </button>
            <div className="h-full w-full overflow-hidden" ref={emblaRef}>
              <div className="flex h-full">
                {photos.map((photo, i) => (
                  <div key={photo} className="relative min-w-0 shrink-0 grow-0 basis-full">
                    <div className="relative mx-auto h-[min(88vh,100%)] w-full max-w-5xl">
                      <Image
                        src={photo}
                        alt=""
                        fill
                        className="object-contain"
                        sizes="100vw"
                        priority={Math.abs(i - index) <= 1}
                        placeholder="blur"
                        blurDataURL={BLUR_DATA_URL}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </div>
            <button
              type="button"
              className="absolute right-3 z-10 hidden size-12 items-center justify-center rounded-full bg-white/10 text-white backdrop-blur hover:bg-white/20 md:inline-flex"
              aria-label={t("next")}
              onClick={goNext}
            >
              <ArrowRight2 size={24} color="currentColor" />
            </button>
          </div>

          <div
            ref={thumbsRef}
            className="no-scrollbar mx-auto flex max-w-full gap-2 overflow-x-auto px-4 pb-6 pt-3"
          >
            {photos.map((photo, i) => (
              <button
                key={photo}
                type="button"
                className={cn(
                  "relative h-[52px] w-[72px] shrink-0 overflow-hidden rounded-[10px] opacity-50 transition-opacity",
                  i === index && "opacity-100 ring-2 ring-white"
                )}
                onClick={() => emblaApi?.scrollTo(i)}
              >
                <Image src={photo} alt="" fill className="object-cover" sizes="72px" />
              </button>
            ))}
          </div>

          <div className="hidden" aria-hidden>
            {preload.map((src) =>
              src ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img key={src} src={src} alt="" />
              ) : null
            )}
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
