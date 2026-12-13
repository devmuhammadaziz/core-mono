"use client";

import Image from "next/image";
import { useEffect, useState } from "react";
import { BLUR_DATA_URL } from "@/lib/constants";
import { HERO_SLIDES } from "@/lib/city-photos";

const INTERVAL_MS = 5000;
const FADE_MS = 900;

export function HeroSlideshow() {
  const [active, setActive] = useState(0);
  const [reduceMotion, setReduceMotion] = useState(false);

  useEffect(() => {
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    const sync = () => setReduceMotion(mq.matches);
    sync();
    mq.addEventListener("change", sync);
    return () => mq.removeEventListener("change", sync);
  }, []);

  useEffect(() => {
    // Warm remaining slides so the first crossfade is not empty.
    HERO_SLIDES.slice(1).forEach((src) => {
      const img = new window.Image();
      img.src = src;
    });
  }, []);

  useEffect(() => {
    if (reduceMotion || HERO_SLIDES.length < 2) return;
    const id = window.setInterval(() => {
      setActive((i) => (i + 1) % HERO_SLIDES.length);
    }, INTERVAL_MS);
    return () => window.clearInterval(id);
  }, [reduceMotion]);

  return (
    <div className="absolute inset-0" aria-hidden>
      {HERO_SLIDES.map((src, index) => {
        const isActive = index === active;
        return (
          <Image
            key={src}
            src={src}
            alt=""
            fill
            priority={index === 0}
            sizes="(max-width: 1280px) 100vw, 1280px"
            placeholder="blur"
            blurDataURL={BLUR_DATA_URL}
            className="object-cover transition-opacity motion-reduce:transition-none"
            style={{
              opacity: isActive ? 1 : 0,
              transitionDuration: reduceMotion ? "0ms" : `${FADE_MS}ms`,
              transitionTimingFunction: "cubic-bezier(0.16, 1, 0.3, 1)",
            }}
          />
        );
      })}
    </div>
  );
}
