"""Latin → Cyrillic letter mapping for channel listing text (not translation)."""

from __future__ import annotations

import re

# Longest digraphs / trigraphs first. Covers common KZ/RU street latin typing.
_DIGRAPHS: tuple[tuple[str, str], ...] = (
    ("shch", "щ"),
    ("Shch", "Щ"),
    ("SHCH", "Щ"),
    ("yo", "ё"),
    ("Yo", "Ё"),
    ("YO", "Ё"),
    ("yu", "ю"),
    ("Yu", "Ю"),
    ("YU", "Ю"),
    ("ya", "я"),
    ("Ya", "Я"),
    ("YA", "Я"),
    ("ye", "е"),
    ("Ye", "Е"),
    ("YE", "Е"),
    ("zh", "ж"),
    ("Zh", "Ж"),
    ("ZH", "Ж"),
    ("kh", "х"),
    ("Kh", "Х"),
    ("KH", "Х"),
    ("ts", "ц"),
    ("Ts", "Ц"),
    ("TS", "Ц"),
    ("ch", "ч"),
    ("Ch", "Ч"),
    ("CH", "Ч"),
    ("sh", "ш"),
    ("Sh", "Ш"),
    ("SH", "Ш"),
    ("gh", "ғ"),
    ("Gh", "Ғ"),
    ("GH", "Ғ"),
)

_SINGLES: dict[str, str] = {
    "a": "а",
    "A": "А",
    "b": "б",
    "B": "Б",
    "c": "к",
    "C": "К",
    "d": "д",
    "D": "Д",
    "e": "е",
    "E": "Е",
    "f": "ф",
    "F": "Ф",
    "g": "г",
    "G": "Г",
    "h": "х",
    "H": "Х",
    "i": "и",
    "I": "И",
    "j": "ж",
    "J": "Ж",
    "k": "к",
    "K": "К",
    "l": "л",
    "L": "Л",
    "m": "м",
    "M": "М",
    "n": "н",
    "N": "Н",
    "o": "о",
    "O": "О",
    "p": "п",
    "P": "П",
    "q": "қ",
    "Q": "Қ",
    "r": "р",
    "R": "Р",
    "s": "с",
    "S": "С",
    "t": "т",
    "T": "Т",
    "u": "у",
    "U": "У",
    "v": "в",
    "V": "В",
    "w": "в",
    "W": "В",
    "x": "кс",
    "X": "Кс",
    "y": "й",
    "Y": "Й",
    "z": "з",
    "Z": "З",
    # Kazakh / extended latin often typed on phone keyboards
    "ä": "ә",
    "Ä": "Ә",
    "ö": "ө",
    "Ö": "Ө",
    "ü": "ү",
    "Ü": "Ү",
    "ñ": "ң",
    "Ñ": "Ң",
    "ğ": "ғ",
    "Ğ": "Ғ",
    "ı": "і",
    "İ": "І",
    "á": "ә",
    "Á": "Ә",
    "ó": "ө",
    "Ó": "Ө",
    "ú": "ү",
    "Ú": "Ү",
}

_LATIN_RE = re.compile(r"[A-Za-zÄÖÜÑĞİäöüñğıÁáÓóÚú]")


def has_latin(text: str) -> bool:
    return bool(_LATIN_RE.search(text))


def latin_to_cyrillic(text: str) -> str:
    """Map Latin letters to Cyrillic. Leaves Cyrillic, digits, punctuation as-is."""
    if not text or not has_latin(text):
        return text

    out: list[str] = []
    i = 0
    n = len(text)
    while i < n:
        matched = False
        for src, dst in _DIGRAPHS:
            if text.startswith(src, i):
                out.append(dst)
                i += len(src)
                matched = True
                break
        if matched:
            continue
        ch = text[i]
        out.append(_SINGLES.get(ch, ch))
        i += 1
    return "".join(out)
