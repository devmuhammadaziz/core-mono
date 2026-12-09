import { normalizePhone } from "./phone";

/** Mask a phone for admin lists. Returns an empty string when the value is not a phone. */
export function maskPhone(raw: string): string {
  const normalized = normalizePhone(raw);
  if (!normalized) {
    return "";
  }

  const digits = normalized.slice(1);
  if (digits.length < 6) {
    return "+••••";
  }

  if (digits.startsWith("7") && digits.length === 11) {
    return `+7\u00A0${digits.slice(1, 4)}\u00A0•••\u00A0••\u00A0${digits.slice(-2)}`;
  }

  return `+${digits.slice(0, 3)}\u00A0•••\u00A0${digits.slice(-2)}`;
}
