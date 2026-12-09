from __future__ import annotations

import re

_PHONE_RE = re.compile(r"\+?\d{10,15}")


def mask_phone(phone: str | None) -> str:
    if not phone:
        return "***"
    digits = re.sub(r"\D", "", phone)
    if len(digits) < 10:
        return "***"
    if phone.strip().startswith("+"):
        prefix = f"+{digits[:1]}"
        rest = digits[1:]
    else:
        prefix = ""
        rest = digits
    if len(rest) < 10:
        return "***"
    country_and_prefix = rest[:4]
    last_two = rest[-2:]
    return f"{prefix}{country_and_prefix} ***-**-{last_two}"


def mask_phones_in_text(text: str) -> str:
    def repl(match: re.Match[str]) -> str:
        return mask_phone(match.group(0))

    return _PHONE_RE.sub(repl, text)