"use client";

import { useEffect, useRef, useState } from "react";
import Image from "next/image";
import { Gallery } from "iconsax-react";
import { cn } from "@/lib/cn";
import { apiOrigin } from "@/lib/public-listings";
import { BLUR_DATA_URL } from "@/lib/constants";

export type SmartImageVariant = "thumb" | "card" | "full";

type Props = {
  src?: string | null;
  alt: string;
  fill?: boolean;
  width?: number;
  height?: number;
  sizes?: string;
  className?: string;
  imageClassName?: string;
  priority?: boolean;
  blurDataUrl?: string | null;
  mediaId?: string | null;
  listingId?: string | null;
  aspectClassName?: string;
};

const reported = new Set<string>();

async function reportBroken(mediaId: string, listingId?: string | null, url?: string) {
  if (!mediaId || reported.has(mediaId)) return;
  reported.add(mediaId);
  try {
    await fetch(`${apiOrigin()}/api/v1/media/report-broken`, {
      method: "POST",
      headers: { "content-type": "application/json", "x-requested-with": "XMLHttpRequest" },
      body: JSON.stringify({ mediaId, listingId: listingId ?? undefined, url }),
    });
  } catch {
    // ignore
  }
}

export function SmartImage({
  src,
  alt,
  fill = true,
  width,
  height,
  sizes,
  className,
  imageClassName,
  priority,
  blurDataUrl,
  mediaId,
  listingId,
  aspectClassName = "aspect-[4/3]",
}: Props) {
  const [loaded, setLoaded] = useState(false);
  const [failed, setFailed] = useState(false);
  const [currentSrc, setCurrentSrc] = useState(src ?? "");
  const retried = useRef(false);

  useEffect(() => {
    setCurrentSrc(src ?? "");
    setLoaded(false);
    setFailed(false);
    retried.current = false;
  }, [src]);

  const placeholder = blurDataUrl || BLUR_DATA_URL;

  return (
    <div
      className={cn(
        "relative overflow-hidden bg-canvas",
        fill ? aspectClassName : null,
        className,
      )}
    >
      {!loaded && !failed ? (
        <div
          className="absolute inset-0 animate-pulse bg-gradient-to-br from-canvas via-primary-soft/40 to-canvas"
          aria-hidden
        />
      ) : null}

      {failed || !currentSrc ? (
        <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 bg-canvas text-muted">
          <Gallery size={24} color="currentColor" variant="Linear" aria-hidden />
          <span className="text-xs font-medium">Image unavailable</span>
        </div>
      ) : (
        <Image
          src={currentSrc}
          alt={alt}
          fill={fill}
          width={fill ? undefined : width}
          height={fill ? undefined : height}
          sizes={sizes}
          priority={priority}
          decoding="async"
          placeholder="blur"
          blurDataURL={placeholder}
          className={cn(
            "object-cover transition-opacity duration-200 ease-out motion-reduce:transition-none",
            loaded ? "opacity-100" : "opacity-0",
            imageClassName,
          )}
          onLoad={() => setLoaded(true)}
          onError={() => {
            if (!retried.current && currentSrc) {
              retried.current = true;
              const bust = `${currentSrc}${currentSrc.includes("?") ? "&" : "?"}retry=1`;
              setCurrentSrc(bust);
              return;
            }
            setFailed(true);
            if (mediaId) void reportBroken(mediaId, listingId, currentSrc);
          }}
        />
      )}
    </div>
  );
}
