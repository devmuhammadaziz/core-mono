type Device = "mobile" | "tablet" | "desktop";

type PageviewEvent = {
  type: "pageview";
  path: string;
  locale: string;
  device: Device;
  referrer?: string;
};

type VitalsEvent = {
  type: "vitals";
  name: "LCP" | "INP" | "CLS" | "TTFB";
  value: number;
  rating: "good" | "needs-improvement" | "poor";
  path: string;
};

export type TelemetryEventName =
  | "search"
  | "listing_view"
  | "phone_reveal"
  | "telegram_click"
  | "message_sent"
  | "favorite_add"
  | "share"
  | "post_start";

type CustomEvent = {
  type: "event";
  name: TelemetryEventName;
  listingId?: string;
  meta?: Record<string, string | number | boolean>;
};

type QueuedEvent = PageviewEvent | VitalsEvent | CustomEvent;

const queue: QueuedEvent[] = [];
let timer: ReturnType<typeof setTimeout> | undefined;
let bound = false;
let vitalsStarted = false;
let sentReferrer = false;

function collectUrl(): string {
  const base = process.env.NEXT_PUBLIC_API_URL ?? "";
  if (!base) return "";
  return `${base.replace(/\/$/, "")}/api/v1/telemetry/collect`;
}

function trackingOff(): boolean {
  if (typeof navigator === "undefined") return true;
  const nav = navigator as Navigator & { doNotTrack?: string | null };
  const browser = globalThis as typeof globalThis & { doNotTrack?: string | null };
  const dnt = nav.doNotTrack ?? browser.doNotTrack ?? null;
  return dnt === "1";
}

function deviceKind(): Device {
  if (typeof window === "undefined") return "desktop";
  if (window.innerWidth < 768) return "mobile";
  if (window.innerWidth < 1024) return "tablet";
  return "desktop";
}

function post(body: string): void {
  const url = collectUrl();
  if (!url) return;
  try {
    if (typeof navigator.sendBeacon === "function") {
      const blob = new Blob([body], { type: "application/json" });
      if (navigator.sendBeacon(url, blob)) return;
    }
  } catch {
    // fall through to fetch
  }
  void fetch(url, {
    method: "POST",
    body,
    keepalive: true,
    credentials: "omit",
    headers: { "content-type": "application/json" },
  }).catch(() => undefined);
}

function takeBatch(): QueuedEvent[] {
  const batch: QueuedEvent[] = [];
  while (queue.length > 0 && batch.length < 10) {
    const next = queue[0];
    if (!next) break;
    const candidate = batch.concat(next);
    const bytes = new TextEncoder().encode(JSON.stringify({ events: candidate })).length;
    if (bytes > 7000 && batch.length > 0) break;
    queue.shift();
    batch.push(next);
  }
  return batch;
}

function flush(): void {
  try {
    if (timer !== undefined) {
      clearTimeout(timer);
      timer = undefined;
    }
    if (trackingOff()) {
      queue.length = 0;
      return;
    }
    while (queue.length > 0) {
      const batch = takeBatch();
      if (batch.length === 0) return;
      post(JSON.stringify({ events: batch }));
    }
  } catch {
    queue.length = 0;
  }
}

function schedule(): void {
  if (timer !== undefined) return;
  timer = setTimeout(() => {
    timer = undefined;
    flush();
  }, 5000);
}

function enqueue(event: QueuedEvent): void {
  try {
    if (trackingOff()) return;
    queue.push(event);
    if (queue.length >= 10) flush();
    else schedule();
  } catch {
    // telemetry must never throw
  }
}

export function bindTelemetryLifecycle(): void {
  if (bound || typeof window === "undefined" || typeof document === "undefined") return;
  bound = true;
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "hidden") flush();
  });
  window.addEventListener("pagehide", () => flush());
}

export function trackPageview(path: string, locale: string): void {
  try {
    const safePath = path.startsWith("/") ? path.slice(0, 200) : `/${path}`.slice(0, 200);
    const referrer = !sentReferrer && typeof document !== "undefined" ? document.referrer : "";
    sentReferrer = true;
    const event: PageviewEvent = {
      type: "pageview",
      path: safePath || "/",
      locale: locale.slice(0, 8),
      device: deviceKind(),
    };
    if (referrer) event.referrer = referrer.slice(0, 200);
    enqueue(event);
  } catch {
    // telemetry must never throw
  }
}

export function trackEvent(
  name: TelemetryEventName,
  options?: { listingId?: string; meta?: Record<string, string | number | boolean> },
): void {
  try {
    const event: CustomEvent = { type: "event", name };
    if (options?.listingId && /^[A-Za-z0-9_-]{1,64}$/.test(options.listingId)) {
      event.listingId = options.listingId;
    }
    if (options?.meta && Object.keys(options.meta).length > 0) {
      event.meta = options.meta;
    }
    enqueue(event);
  } catch {
    // telemetry must never throw
  }
}

function currentPath(): string {
  if (typeof window === "undefined") return "/";
  const stripped = window.location.pathname.replace(/^\/(ru|kk|en)(?=\/|$)/, "") || "/";
  return stripped.slice(0, 200);
}

export async function trackVitals(): Promise<void> {
  if (vitalsStarted || trackingOff()) return;
  vitalsStarted = true;
  try {
    const webVitals = await import("web-vitals");
    const report = (metric: { name: string; value: number; rating: string }) => {
      if (metric.name !== "LCP" && metric.name !== "INP" && metric.name !== "CLS" && metric.name !== "TTFB") return;
      if (metric.rating !== "good" && metric.rating !== "needs-improvement" && metric.rating !== "poor") return;
      if (!Number.isFinite(metric.value) || metric.value < 0) return;
      enqueue({
        type: "vitals",
        name: metric.name,
        value: metric.value,
        rating: metric.rating,
        path: currentPath(),
      });
    };
    webVitals.onCLS(report);
    webVitals.onINP(report);
    webVitals.onLCP(report);
    webVitals.onTTFB(report);
  } catch {
    vitalsStarted = false;
  }
}
