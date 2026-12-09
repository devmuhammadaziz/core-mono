from __future__ import annotations

from typing import Any

from aiogram import F, Router
from aiogram.filters import Command
from aiogram.fsm.context import FSMContext
from aiogram.types import CallbackQuery, InlineKeyboardButton, InlineKeyboardMarkup, Message

from bot.api_client import ApiClient, ApiError
from bot.flows.validators import normalize_kz_phone
from bot.i18n import t
from bot.keyboards import main_menu_keyboard, share_phone_keyboard
from bot.states import RegistrationFSM

router = Router(name="settings")


def _settings_markup(lang: str) -> InlineKeyboardMarkup:
    return InlineKeyboardMarkup(
        inline_keyboard=[
            [
                InlineKeyboardButton(
                    text=t(lang, "settings.language"),
                    callback_data="set:lang",
                ),
            ],
            [
                InlineKeyboardButton(
                    text=t(lang, "settings.change_phone"),
                    callback_data="set:phone",
                ),
            ],
            [
                InlineKeyboardButton(
                    text=t(lang, "settings.profile"),
                    callback_data="set:profile",
                ),
            ],
        ],
    )


async def open_settings(message: Message, lang: str) -> None:
    await message.answer(t(lang, "settings.title"), reply_markup=_settings_markup(lang))


@router.callback_query(F.data == "set:lang")
async def settings_language_menu(callback: CallbackQuery, api_user: dict[str, Any] | None = None) -> None:
    lang = _lang(api_user)
    markup = InlineKeyboardMarkup(
        inline_keyboard=[
            [
                InlineKeyboardButton(text="🇷🇺 Русский", callback_data="set:lang:ru"),
                InlineKeyboardButton(text="🇰🇿 Қазақша", callback_data="set:lang:kk"),
            ],
        ],
    )
    await callback.answer()
    if callback.message:
        await callback.message.answer(t(lang, "language.pick"), reply_markup=markup)


@router.callback_query(F.data.startswith("set:lang:"))
async def settings_language_apply(
    callback: CallbackQuery,
    api: ApiClient,
    api_user: dict[str, Any] | None = None,
) -> None:
    if not callback.from_user:
        return
    new_lang = (callback.data or "").split(":")[-1]
    if new_lang not in ("ru", "kk"):
        return
    try:
        await api.patch_user(callback.from_user.id, language=new_lang)
    except ApiError:
        await callback.answer(t(new_lang, "error.api.unavailable"), show_alert=True)
        return
    await callback.answer()
    if callback.message:
        await callback.message.answer(t(new_lang, "language.changed"))
        await callback.message.answer(
            t(new_lang, "settings.title"),
            reply_markup=_settings_markup(new_lang),
        )
        await callback.message.answer(
            t(new_lang, "registration.greeting", name=callback.from_user.first_name or ""),
            reply_markup=main_menu_keyboard(new_lang),
        )


@router.callback_query(F.data == "set:phone")
async def settings_change_phone(callback: CallbackQuery, state: FSMContext, api_user: dict[str, Any] | None = None) -> None:
    lang = _lang(api_user)
    await state.set_state(RegistrationFSM.phone)
    await state.update_data(reg_lang=lang, _settings_phone_change=True)
    await callback.answer()
    if callback.message:
        await callback.message.answer(
            t(lang, "registration.welcome"),
            reply_markup=share_phone_keyboard(lang),
        )


async def apply_phone_change_from_contact(
    message: Message,
    state: FSMContext,
    api: ApiClient,
    lang: str,
) -> None:
    assert message.from_user and message.contact
    if message.contact.user_id != message.from_user.id:
        await message.answer(t(lang, "registration.need_button"))
        return
    ok, phone, err = normalize_kz_phone(message.contact.phone_number, accept_telegram_e164=True)
    if not ok:
        await message.answer(t(lang, err or "error.phone.invalid"))
        return
    try:
        await api.patch_user(message.from_user.id, phone=str(phone))
        await api.register_user(message.from_user.id, phone=str(phone), language=lang)
    except ApiError:
        await message.answer(t(lang, "error.api.unavailable"))
        return
    await state.clear()
    await message.answer(t(lang, "registration.done"), reply_markup=main_menu_keyboard(lang))


@router.callback_query(F.data == "set:profile")
async def settings_profile(callback: CallbackQuery, api_user: dict[str, Any] | None = None) -> None:
    lang = _lang(api_user)
    await callback.answer()
    if not callback.message or not isinstance(api_user, dict):
        return
    name_parts = [api_user.get("firstName"), api_user.get("lastName")]
    name = " ".join(p for p in name_parts if p) or "—"
    username = api_user.get("username")
    uname_line = (
        t(lang, "profile.username", username=username)
        if username
        else t(lang, "profile.no_username")
    )
    registered = (api_user.get("registeredAt") or api_user.get("createdAt") or "")[:10]
    text = "\n".join(
        [
            t(lang, "profile.title"),
            t(lang, "profile.name", name=name),
            uname_line,
            t(lang, "profile.phone", phone=api_user.get("phone") or "—"),
            t(lang, "profile.language", language=lang.upper()),
            t(lang, "profile.listings_count", count=api_user.get("listingsCount", 0)),
            t(lang, "profile.registered", date=registered or "—"),
        ],
    )
    await callback.message.answer(text)


def _lang(api_user: dict[str, Any] | None) -> str:
    if isinstance(api_user, dict) and api_user.get("language") in ("ru", "kk"):
        return str(api_user["language"])
    return "ru"