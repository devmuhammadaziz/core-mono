export type ParseOk<T> = { ok: true; value: T };
export type ParseFail = { ok: false; code: string };
export type ParseResult<T> = ParseOk<T> | ParseFail;

const SPACE_CHARS = ["\u00a0", "\u202f", "\u2009", "\u2007"];
const UNIT_PATTERN =
  /(?:м²|м2|кв\.?\s*м|квм|метр|metr|kvadrat|кв|сот|sot|тг|тенге|₸|kzt|\$|usd)/i;
const LETTER_PATTERN = /[a-zа-яёқғүұіңөһ]/i;
const URL_PATTERN = /(?:https?:\/\/|www\.|t\.me\/|\.kz\b|\.com\b|\.org\b|\.net\b)/i;
const HANDLE_PATTERN = /@[\w\d_]{3,}/;
const PHONE_LIKE_PATTERN = /\d{7,}/;
const SCIENTIFIC_PATTERN = /\d+\s*[eE][+-]?\d+/;

export function normalizeInput(text: string): string {
  let normalized = text.normalize("NFKC");
  for (const ch of SPACE_CHARS) normalized = normalized.replaceAll(ch, " ");
  return normalized.trim();
}

function fail(code: string): ParseFail {
  return { ok: false, code };
}

function parseGroupedInteger(text: string): string | null {
  const stripped = text.trim();
  if (!stripped.includes(" ")) return stripped.length > 0 && /^\d+$/.test(stripped) ? stripped : null;
  const parts = stripped.split(" ");
  if (!parts.every((part) => /^\d+$/.test(part))) return null;
  const head = parts[0];
  if (!head || head.length === 0 || head.length > 3) return null;
  for (const part of parts.slice(1)) {
    if (part.length !== 3) return null;
  }
  return parts.join("");
}

export function parseNumberText(
  text: string,
  options: { allowFloat: boolean; min: number; max: number; maxDecimals?: number },
): ParseResult<number> {
  const raw = normalizeInput(text);
  if (!raw) return fail("empty");
  if (SCIENTIFIC_PATTERN.test(raw)) return fail("scientific");
  if (UNIT_PATTERN.test(raw) || LETTER_PATTERN.test(raw)) return fail("units");
  if (raw.startsWith("-")) return fail("negative");

  const compact = raw.replaceAll(" ", "");
  const dots = compact.split(".").length - 1;
  const commas = compact.split(",").length - 1;
  const seps = dots + commas;
  let value: number;

  if (!options.allowFloat) {
    if (seps > 0) return fail("integer");
    const grouped = parseGroupedInteger(raw);
    if (grouped === null) return fail("grouping");
    value = Number(grouped);
  } else if (seps > 1) {
    return fail("separators");
  } else if (seps === 1) {
    const sep = dots ? "." : ",";
    const parts = compact.split(sep);
    const whole = parts[0];
    const frac = parts[1];
    if (!whole || !frac) return fail("separators");
    if (frac.length > (options.maxDecimals ?? 2)) return fail("decimals");
    value = Number(`${whole}.${frac}`);
  } else {
    const grouped = parseGroupedInteger(raw);
    if (grouped === null) return fail("grouping");
    value = Number(grouped);
  }

  if (!Number.isFinite(value)) return fail("invalid");
  if (value < options.min || value > options.max) return fail("range");
  if (!options.allowFloat) return { ok: true, value: Math.trunc(value) };
  const factor = 10 ** (options.maxDecimals ?? 2);
  return { ok: true, value: Math.round(value * factor) / factor };
}

export function parseIntegerText(text: string, min: number, max: number): ParseResult<number> {
  return parseNumberText(text, { allowFloat: false, min, max, maxDecimals: 0 });
}

export function normalizePhone(text: string): ParseResult<string> {
  const raw = normalizeInput(text);
  if (!raw) return fail("phone");
  let digits = raw.replace(/\D/g, "");
  if (!digits) return fail("phone");
  if (!raw.startsWith("+")) {
    if (digits.length === 11 && digits.startsWith("8")) digits = `7${digits.slice(1)}`;
    else if (digits.length === 10) digits = `7${digits}`;
  }
  if (digits.length < 8 || digits.length > 15) return fail("phone");
  return { ok: true, value: `+${digits}` };
}

function rejectFreeText(text: string): string | null {
  if (URL_PATTERN.test(text)) return "url";
  if (HANDLE_PATTERN.test(text)) return "handle";
  if (PHONE_LIKE_PATTERN.test(text)) return "phone_like";
  let count = 1;
  let prev = "";
  for (const ch of text) {
    if (ch === prev) {
      count += 1;
      if (count >= 8) return "repeat";
    } else {
      count = 1;
      prev = ch;
    }
  }
  return null;
}

export function cleanText(text: string, minLen: number, maxLen: number): ParseResult<string> {
  const collapsed = normalizeInput(text).replace(/\s+/g, " ");
  if (collapsed.length < minLen) return fail("too_short");
  if (collapsed.length > maxLen) return fail("too_long");
  const rejected = rejectFreeText(collapsed);
  if (rejected) return fail(rejected);
  if (!/[a-zA-Zа-яА-ЯёЁқғүұіңөһҚҒҮҰІҢӨҺ]/.test(collapsed)) return fail("no_letter");
  return { ok: true, value: collapsed };
}

export function cleanDescription(text: string): ParseResult<string> {
  const raw = normalizeInput(text);
  if (raw.split(/\r?\n/).length > 8) return fail("too_many_lines");
  const collapsed = raw.replace(/[ \t]+/g, " ").replace(/\n{3,}/g, "\n\n").trim();
  if (collapsed.length < 10) return fail("too_short");
  if (collapsed.length > 600) return fail("too_long");
  const rejected = rejectFreeText(collapsed.replaceAll("\n", " "));
  if (rejected) return fail(rejected);
  return { ok: true, value: collapsed };
}

export function validateFloorLeTotal(floor: number, floorsTotal: number): ParseResult<true> {
  if (floor > floorsTotal) return fail("floor_gt_total");
  return { ok: true, value: true };
}

export function validateKitchenLtTotal(kitchen: number, total: number): ParseResult<true> {
  if (kitchen >= total) return fail("kitchen_gte_total");
  return { ok: true, value: true };
}

export function inRange(value: number, min: number, max: number): boolean {
  return Number.isFinite(value) && value >= min && value <= max;
}
