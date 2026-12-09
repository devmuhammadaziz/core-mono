from __future__ import annotations

from collections.abc import Sequence

from aiogram.types import (
    InlineKeyboardButton,
    InlineKeyboardMarkup,
    KeyboardButton,
    ReplyKeyboardMarkup,
    ReplyKeyboardRemove,
)

from bot.i18n import t


def language_keyboard() -> InlineKeyboardMarkup:
    return InlineKeyboardMarkup(
        inline_keyboard=[
            [
                InlineKeyboardButton(text="🇷🇺 Русский", callback_data="lang:ru"),
                InlineKeyboardButton(text="🇰🇿 Қазақша", callback_data="lang:kk"),
            ],
        ],
    )


def share_phone_keyboard(lang: str) -> ReplyKeyboardMarkup:
    return ReplyKeyboardMarkup(
        keyboard=[
            [
                KeyboardButton(
                    text=t(lang, "registration.share_phone_button"),
                    request_contact=True,
                ),
            ],
        ],
        resize_keyboard=True,
        one_time_keyboard=True,
    )


def main_menu_keyboard(lang: str) -> ReplyKeyboardMarkup:
    return ReplyKeyboardMarkup(
        keyboard=[
            [
                KeyboardButton(text=t(lang, "main_menu.post")),
                KeyboardButton(text=t(lang, "main_menu.my_listings")),
            ],
            [
                KeyboardButton(text=t(lang, "main_menu.settings")),
                KeyboardButton(text=t(lang, "main_menu.help")),
            ],
        ],
        resize_keyboard=True,
    )


def nav_keyboard(lang: str, *, skip: bool = False) -> ReplyKeyboardMarkup:
    row: list[KeyboardButton] = [
        KeyboardButton(text=t(lang, "nav.back")),
        KeyboardButton(text=t(lang, "nav.cancel")),
    ]
    rows: list[list[KeyboardButton]] = [row]
    if skip:
        rows.append([KeyboardButton(text=t(lang, "nav.skip"))])
    return ReplyKeyboardMarkup(keyboard=rows, resize_keyboard=True)


def photos_keyboard(lang: str) -> ReplyKeyboardMarkup:
    # Photos auto-advance after the first batch — only nav remains.
    return ReplyKeyboardMarkup(
        keyboard=[
            [
                KeyboardButton(text=t(lang, "nav.back")),
                KeyboardButton(text=t(lang, "nav.cancel")),
            ],
        ],
        resize_keyboard=True,
    )


def preview_keyboard(lang: str) -> ReplyKeyboardMarkup:
    return ReplyKeyboardMarkup(
        keyboard=[
            [KeyboardButton(text=t(lang, "preview.submit"))],
            [
                KeyboardButton(text=t(lang, "preview.edit")),
                KeyboardButton(text=t(lang, "nav.cancel")),
            ],
        ],
        resize_keyboard=True,
    )


def cancel_confirm_keyboard(lang: str) -> ReplyKeyboardMarkup:
    return ReplyKeyboardMarkup(
        keyboard=[
            [
                KeyboardButton(text=t(lang, "nav.yes")),
                KeyboardButton(text=t(lang, "nav.no")),
            ],
        ],
        resize_keyboard=True,
        one_time_keyboard=True,
    )


def choice_keyboard(
    lang: str,
    *,
    prefix: str,
    options: Sequence[tuple[str, str]],
    columns: int = 2,
) -> InlineKeyboardMarkup:
    rows: list[list[InlineKeyboardButton]] = []
    current: list[InlineKeyboardButton] = []
    for value, label_key in options:
        current.append(
            InlineKeyboardButton(
                text=t(lang, label_key),
                callback_data=f"{prefix}:{value}",
            ),
        )
        if len(current) >= columns:
            rows.append(current)
            current = []
    if current:
        rows.append(current)
    return InlineKeyboardMarkup(inline_keyboard=rows)


def multi_keyboard(
    lang: str,
    *,
    prefix: str,
    options: Sequence[tuple[str, str]],
    selected: frozenset[str] | set[str],
    columns: int = 2,
) -> InlineKeyboardMarkup:
    rows: list[list[InlineKeyboardButton]] = []
    current: list[InlineKeyboardButton] = []
    for value, label_key in options:
        label = t(lang, label_key)
        if value in selected:
            label = f"✅ {label}"
        current.append(
            InlineKeyboardButton(
                text=label,
                callback_data=f"{prefix}:toggle:{value}",
            ),
        )
        if len(current) >= columns:
            rows.append(current)
            current = []
    if current:
        rows.append(current)
    rows.append(
        [
            InlineKeyboardButton(
                text=t(lang, "nav.done"),
                callback_data=f"{prefix}:done",
            ),
        ],
    )
    return InlineKeyboardMarkup(inline_keyboard=rows)


def remove_keyboard() -> ReplyKeyboardRemove:
    return ReplyKeyboardRemove()