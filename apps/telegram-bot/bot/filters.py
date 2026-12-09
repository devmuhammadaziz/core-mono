from __future__ import annotations

from aiogram.filters import BaseFilter
from aiogram.types import Message

from bot.i18n import t


class LocalizedText(BaseFilter):
    def __init__(self, *keys: str) -> None:
        self._keys = keys

    async def __call__(self, message: Message) -> bool:
        text = message.text
        if not text:
            return False
        for key in self._keys:
            for lang in ("ru", "kk"):
                try:
                    if text == t(lang, key):
                        return True
                except KeyError:
                    continue
        return False