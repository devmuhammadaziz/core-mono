"use client";

import { useEffect, useRef, useState } from "react";
import Image from "next/image";
import { Gallery } from "iconsax-react";
import { cn } from "@/lib/cn";

type Props = {
  src?: string | null;
  alt: string;
  className?: string;
  imageClassName?: string;
  priority?: boolean;
  blurDataUrl?: string | null;
  sizes?: string;
};

const FALLBACK =
  "data:image/jpeg;base64,/9j/4AAQSkZJRgABAQAAAQABAAD/2wBDAAgGBgcGBQgHBwcJCQgKDBQNDAsLDBkSEw8UHRofHh0aHBwgJC4nICIsIxwcKDcpLDAxNDQ0Hyc5PTgyPC4zNDL/2wBDAQkJCQwLDBgNDRgyIRwhMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjL/wAARCAABAAEDASIAAhEBAxEB/8QAFQABAQAAAAAAAAAAAAAAAAAAAAn/xAAUEAEAAAAAAAAAAAAAAAAAAAAA/8QAFQEBAQAAAAAAAAAAAAAAAAAAAAX/xAAUEQEAAAAAAAAAAAAAAAAAAAAA/9oADAMBAAIQAxAAAAGcP//EABQQAQAAAAAAAAAAAAAAAAAAAAD/2gAIAQEAAQUCf//EABQRAQAAAAAAAAAAAAAAAAAAAAD/2gAIAQMBAT8Bf//EABQRAQAAAAAAAAAAAAAAAAAAAAD/2gAIAQIBAT8Bf//Z";

export function SmartImage({
  src,
  alt,
  className,
  imageClassName,
  priority,
  blurDataUrl,
  sizes = "(max-width: 768px) 100vw, 50vw",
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

  return (
    <div className={cn("relative aspect-[4/3] overflow-hidden rounded-[12px] bg-canvas", className)}>
      {!loaded && !failed ? (
        <div className="absolute inset-0 animate-pulse bg-gradient-to-br from-canvas via-primary-soft/40 to-canvas" />
      ) : null}
      {failed || !currentSrc ? (
        <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 text-muted">
          <Gallery size={24} color="currentColor" variant="Linear" aria-hidden />
          <span className="text-xs font-medium">Image unavailable</span>
        </div>
      ) : (
        <Image
          src={currentSrc}
          alt={alt}
          fill
          sizes={sizes}
          priority={priority}
          decoding="async"
          placeholder="blur"
          blurDataURL={blurDataUrl || FALLBACK}
          className={cn(
            "object-cover transition-opacity duration-200 motion-reduce:transition-none",
            loaded ? "opacity-100" : "opacity-0",
            imageClassName,
          )}
          onLoad={() => setLoaded(true)}
          onError={() => {
            if (!retried.current && currentSrc) {
              retried.current = true;
              setCurrentSrc(`${currentSrc}${currentSrc.includes("?") ? "&" : "?"}retry=1`);
              return;
            }
            setFailed(true);
          }}
        />
      )}
    </div>
  );
}
