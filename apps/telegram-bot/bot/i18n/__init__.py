from __future__ import annotations

from bot.i18n import kk, ru

_LANG_PACKS: dict[str, dict[str, str]] = {
    "ru": ru.MESSAGES,
    "kk": kk.MESSAGES,
}


def t(lang: str, key: str, **kwargs: object) -> str:
    pack = _LANG_PACKS.get(lang) or _LANG_PACKS["ru"]
    if key not in pack:
        if key not in ru.MESSAGES:
            raise KeyError(f"Missing i18n key: {key}")
        text = ru.MESSAGES[key]
    else:
        text = pack[key]
    if kwargs:
        return text.format(**kwargs)
    return text


def assert_parity() -> None:
    ru_keys = set(ru.MESSAGES)
    kk_keys = set(kk.MESSAGES)
    missing_kk = ru_keys - kk_keys
    missing_ru = kk_keys - ru_keys
    if missing_kk or missing_ru:
        raise RuntimeError(
            f"i18n parity broken: missing_kk={sorted(missing_kk)[:5]}, "
            f"missing_ru={sorted(missing_ru)[:5]}"
        )