/** Normalize any international phone to E.164 (+digits). KZ local habits still work. */
export function normalizePhone(raw: string): string | null {
  const trimmed = raw.trim();
  if (!trimmed) {
    return null;
  }

  let digits = trimmed.replace(/\D/g, "");
  if (!digits) {
    return null;
  }

  // Kazakhstan local forms when typed without "+"
  if (!trimmed.startsWith("+")) {
    if (digits.length === 11 && digits.startsWith("8")) {
      digits = `7${digits.slice(1)}`;
    } else if (digits.length === 10 && digits.startsWith("7")) {
      digits = `7${digits}`;
    } else if (digits.length === 10) {
      digits = `7${digits}`;
    }
  }

  if (digits.length < 8 || digits.length > 15) {
    return null;
  }

  return `+${digits}`;
}

/** @deprecated Use normalizePhone — kept for older imports. */
export function normalizeKzPhone(raw: string): string | null {
  return normalizePhone(raw);
}
