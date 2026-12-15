from __future__ import annotations

import re
import unicodedata
from datetime import date, datetime, timedelta
from typing import Any

ValidationResult = tuple[bool, Any, str | None]

_SPACE_CHARS = ("\u00a0", "\u202f", "\u2009", "\u2007")
_UNIT_PATTERN = re.compile(
    r"(?i)(м²|м2|кв\.?\s*м|квм|метр|metr|kvadrat|кв|сот|sot|тг|тенге|₸|kzt|\$|usd)",
)
_LETTER_PATTERN = re.compile(r"[a-zа-яёқғүұіңөһA-ZА-ЯЁҚҒҮҰІҢӨҺ]")
_URL_PATTERN = re.compile(
    r"(?i)(https?://|www\.|t\.me/|\.kz\b|\.com\b|\.org\b|\.net\b)",
)
_HANDLE_PATTERN = re.compile(r"@[\w\d_]{3,}")
_PHONE_LIKE_PATTERN = re.compile(r"\d{7,}")
_SCIENTIFIC_PATTERN = re.compile(r"(?i)\d+\s*[eE][+-]?\d+")

_IMMEDIATE_DATE_WORDS = frozenset(
    {
        "сразу",
        "сейчас",
        "дереу",
        "қазір",
        "now",
    },
)


def normalize_input(text: str) -> str:
    normalized = unicodedata.normalize("NFKC", text)
    for ch in _SPACE_CHARS:
        normalized = normalized.replace(ch, " ")
    return normalized.strip()


def _to_cyrillic_free_text(text: str) -> str:
    from bot.render.cyrillic import latin_to_cyrillic

    return latin_to_cyrillic(text)


def parse_number(
    text: str,
    *,
    allow_float: bool,
    min_value: float,
    max_value: float,
    max_decimals: int = 2,
    range_error_key: str = "error.number.out_of_range",
) -> ValidationResult:
    raw = normalize_input(text)
    if not raw:
        return False, None, "error.number.empty"

    if _SCIENTIFIC_PATTERN.search(raw):
        return False, None, "error.number.scientific"

    if _UNIT_PATTERN.search(raw) or _LETTER_PATTERN.search(raw):
        return False, None, "error.number.units"

    if raw.startswith("-"):
        return False, None, "error.number.negative"

    compact = raw.replace(" ", "")
    dot_count = compact.count(".")
    comma_count = compact.count(",")
    sep_count = dot_count + comma_count

    if not allow_float:
        if sep_count > 0:
            return False, None, "error.number.integer_required"
        grouped = _parse_grouped_integer(raw)
        if grouped is None:
            return False, None, "error.number.invalid_grouping"
        value = float(grouped)
        if not grouped.isdigit() and " " not in raw:
            return False, None, "error.number.integer_required"
    else:
        if sep_count > 1:
            return False, None, "error.number.multiple_separators"
        if sep_count == 1:
            sep = "." if dot_count else ","
            parts = compact.split(sep)
            if len(parts) != 2 or not parts[0] or not parts[1]:
                return False, None, "error.number.multiple_separators"
            if len(parts[1]) > max_decimals:
                return False, None, "error.number.decimals"
            try:
                value = float(f"{parts[0]}.{parts[1]}")
            except ValueError:
                return False, None, "error.number.invalid"
        else:
            grouped = _parse_grouped_integer(raw)
            if grouped is None:
                return False, None, "error.number.invalid_grouping"
            try:
                value = float(grouped)
            except ValueError:
                return False, None, "error.number.invalid"

    if value < min_value or value > max_value:
        return False, None, range_error_key

    if not allow_float:
        return True, int(value), None
    rounded = round(value, max_decimals)
    return True, rounded, None


def parse_int(
    text: str,
    *,
    min_value: int,
    max_value: int,
    range_error_key: str = "error.int.out_of_range",
) -> ValidationResult:
    ok, value, err = parse_number(
        text,
        allow_float=False,
        min_value=min_value,
        max_value=max_value,
        max_decimals=0,
        range_error_key=range_error_key,
    )
    if not ok:
        if err in {"error.number.integer_required", "error.number.invalid_grouping"}:
            return False, None, err
        if err == "error.number.out_of_range":
            return False, None, range_error_key
        return False, None, err
    return True, int(value), None


def normalize_phone(text: str, *, accept_telegram_e164: bool = True) -> ValidationResult:
    """Normalize any international phone to E.164 (+digits).

    Kazakhstan local habits still work (8… / 10-digit without +).
    Non-KZ numbers (e.g. +998…) are accepted as-is.
    """
    del accept_telegram_e164  # kept for call-site compatibility
    raw = normalize_input(text)
    if not raw:
        return False, None, "error.phone.invalid"

    digits = re.sub(r"\D", "", raw)
    if not digits:
        return False, None, "error.phone.invalid"

    # Local KZ forms when typed without an explicit "+" country code.
    if not raw.strip().startswith("+"):
        if len(digits) == 11 and digits.startswith("8"):
            digits = "7" + digits[1:]
        elif len(digits) == 10:
            digits = "7" + digits

    if len(digits) < 8 or len(digits) > 15:
        return False, None, "error.phone.invalid"

    return True, f"+{digits}", None


def normalize_kz_phone(text: str, *, accept_telegram_e164: bool = True) -> ValidationResult:
    """Backward-compatible alias — accepts any international number."""
    return normalize_phone(text, accept_telegram_e164=accept_telegram_e164)


def clean_text(
    text: str,
    *,
    min_len: int,
    max_len: int,
) -> ValidationResult:
    raw = normalize_input(text)
    collapsed = re.sub(r"\s+", " ", raw)
    if len(collapsed) < min_len:
        return False, None, "error.text.too_short"
    if len(collapsed) > max_len:
        return False, None, "error.text.too_long"
    reject = _reject_free_text(collapsed)
    if reject:
        return False, None, reject
    if not re.search(r"[a-zA-Zа-яА-ЯёЁқғүұіңөһҚҒҮҰІҢӨҺ]", collapsed):
        return False, None, "error.text.no_letter"
    return True, _to_cyrillic_free_text(collapsed), None


def clean_description(text: str) -> ValidationResult:
    raw = normalize_input(text)
    lines = raw.splitlines()
    if len(lines) > 8:
        return False, None, "error.description.too_many_lines"
    collapsed = re.sub(r"[ \t]+", " ", raw)
    collapsed = re.sub(r"\n{3,}", "\n\n", collapsed).strip()
    if len(collapsed) < 10:
        return False, None, "error.description.too_short"
    if len(collapsed) > 600:
        return False, None, "error.description.too_long"
    reject = _reject_free_text(collapsed.replace("\n", " "))
    if reject:
        return False, None, reject
    return True, _to_cyrillic_free_text(collapsed), None


def parse_date(
    text: str,
    *,
    today: date | None = None,
    max_days_ahead: int = 365,
) -> ValidationResult:
    raw = normalize_input(text).lower()
    if raw in _IMMEDIATE_DATE_WORDS:
        return True, "immediate", None

    try:
        parsed = datetime.strptime(raw, "%d.%m.%Y").date()
    except ValueError:
        return False, None, "error.date.invalid"

    ref = today or date.today()
    if parsed < ref:
        return False, None, "error.date.past"
    if parsed > ref + timedelta(days=max_days_ahead):
        return False, None, "error.date.too_far"
    return True, parsed.isoformat(), None


def validate_floor_le_total(floor: int, floors_total: int) -> ValidationResult:
    if floor > floors_total:
        return False, None, "error.floor.gt_total"
    return True, None, None


def validate_kitchen_lt_total(kitchen_area: float, area_total: float) -> ValidationResult:
    if kitchen_area >= area_total:
        return False, None, "error.kitchen.gte_total"
    return True, None, None


def _parse_grouped_integer(text: str) -> str | None:
    stripped = text.strip()
    if " " not in stripped:
        if stripped.isdigit():
            return stripped
        return None
    parts = stripped.split()
    if not all(p.isdigit() for p in parts):
        return None
    if len(parts[0]) > 3 or len(parts[0]) == 0:
        return None
    for part in parts[1:]:
        if len(part) != 3:
            return None
    return "".join(parts)


def _reject_free_text(text: str) -> str | None:
    if _URL_PATTERN.search(text):
        return "error.text.url"
    if _HANDLE_PATTERN.search(text):
        return "error.text.handle"
    if _PHONE_LIKE_PATTERN.search(text):
        return "error.text.phone_like"
    if _has_long_repeat(text):
        return "error.text.repeat"
    return None


def _has_long_repeat(text: str) -> bool:
    count = 1
    prev: str | None = None
    for ch in text:
        if ch == prev:
            count += 1
            if count >= 8:
                return True
        else:
            count = 1
            prev = ch
    return False