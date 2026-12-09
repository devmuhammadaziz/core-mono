const ALLOWED_TAGS = new Set(["a", "b", "strong", "i", "em", "u", "br", "p", "ul", "ol", "li"]);

const SAFE_HREF = /^https?:\/\/[^\s"'<>\\]+$/i;

function escapeAttr(value: string): string {
  return value.replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;");
}

function isSafeHref(href: string): boolean {
  if (!SAFE_HREF.test(href) || href.includes("&")) {
    return false;
  }
  try {
    const url = new URL(href);
    if (url.username || url.password) {
      return false;
    }
    return url.protocol === "http:" || url.protocol === "https:";
  } catch {
    return false;
  }
}

function sanitizeTag(full: string, rawName: string, rawAttrs: string): string {
  const name = rawName.toLowerCase();
  if (!ALLOWED_TAGS.has(name)) {
    return "";
  }
  if (full.startsWith("</")) {
    return name === "br" ? "" : `</${name}>`;
  }
  if (name === "br") {
    return "<br>";
  }
  if (name !== "a") {
    return `<${name}>`;
  }

  const hrefMatch = /href\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))/i.exec(rawAttrs);
  const href = (hrefMatch?.[1] ?? hrefMatch?.[2] ?? hrefMatch?.[3] ?? "").trim();
  if (!isSafeHref(href)) {
    return "";
  }
  return `<a href="${escapeAttr(href)}" rel="noopener noreferrer">`;
}

/** Keep a small Telegram-safe HTML subset. Links must be http(s) with no other attributes. */
export function sanitizeBroadcastHtml(input: string): string {
  const stripped = input
    .replace(/\0/g, "")
    .replace(/<!--[\s\S]*?-->/g, "")
    .replace(/<(script|style|iframe|object|embed|link|meta)\b[^>]*>[\s\S]*?<\/\1>/gi, "")
    .replace(/<(script|style|iframe|object|embed|link|meta)\b[^>]*\/?>/gi, "");

  return stripped
    .replace(/<\/?\s*([a-zA-Z0-9]+)([^>]*)>/g, (full, rawName: string, rawAttrs: string) =>
      sanitizeTag(full, rawName, rawAttrs),
    )
    .replace(/\s(?:on[a-z]+|style)\s*=\s*("[^"]*"|'[^']*'|[^\s>]+)/gi, "");
}
