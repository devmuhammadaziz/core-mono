"use client";

import { useEffect } from "react";
import { useLocale } from "next-intl";
import { usePathname } from "@/i18n/routing";
import { bindTelemetryLifecycle, trackPageview, trackVitals } from "@/lib/telemetry";

export function TelemetryProvider() {
  const pathname = usePathname();
  const locale = useLocale();

  useEffect(() => {
    bindTelemetryLifecycle();
  }, []);

  useEffect(() => {
    trackPageview(pathname || "/", locale);
  }, [pathname, locale]);

  useEffect(() => {
    const win = window as Window & {
      requestIdleCallback?: (callback: () => void, options?: { timeout: number }) => number;
      cancelIdleCallback?: (id: number) => void;
    };
    let cancelled = false;
    let idleId = 0;
    let timeoutId = 0;
    const start = () => {
      if (!cancelled) void trackVitals();
    };
    if (typeof win.requestIdleCallback === "function") {
      idleId = win.requestIdleCallback(start, { timeout: 2000 });
    } else {
      timeoutId = window.setTimeout(start, 1);
    }
    return () => {
      cancelled = true;
      if (idleId && typeof win.cancelIdleCallback === "function") win.cancelIdleCallback(idleId);
      if (timeoutId) window.clearTimeout(timeoutId);
    };
  }, []);

  return null;
}
