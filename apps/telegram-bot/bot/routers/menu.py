from __future__ import annotations

from typing import Any

from aiogram import Router
from aiogram.filters import Command
from aiogram.fsm.context import FSMContext
from aiogram.types import Message

from bot.config import get_settings
from bot.filters import LocalizedText
from bot.flows.engine import start_posting
from bot.i18n import t
from bot.keyboards import share_phone_keyboard
from bot.routers.mylistings import show_my_listings
from bot.routers.settings import open_settings

router = Router(name="menu")


def _lang(api_user: dict[str, Any] | None) -> str:
    if isinstance(api_user, dict) and api_user.get("language") in ("ru", "kk"):
        return str(api_user["language"])
    return "ru"


async def _require_registered(
    message: Message,
    api_user: dict[str, Any] | None,
    lang: str,
) -> bool:
    if isinstance(api_user, dict) and api_user.get("phoneVerified"):
        return True
    await message.answer(
        t(lang, "registration.welcome"),
        reply_markup=share_phone_keyboard(lang),
    )
    return False


@router.message(LocalizedText("main_menu.post"))
@router.message(Command("post"))
async def menu_post(
    message: Message,
    state: FSMContext,
    api_user: dict[str, Any] | None = None,
) -> None:
    lang = _lang(api_user)
    if not await _require_registered(message, api_user, lang):
        return
    await start_posting(message, state, lang, api_user, bot=message.bot)


@router.message(LocalizedText("main_menu.my_listings"))
@router.message(Command("mylistings"))
async def menu_my_listings(
    message: Message,
    api: Any,
    api_user: dict[str, Any] | None = None,
) -> None:
    lang = _lang(api_user)
    if not await _require_registered(message, api_user, lang):
        return
    await show_my_listings(message, api, api_user)


@router.message(LocalizedText("main_menu.settings"))
@router.message(Command("settings"))
async def menu_settings(message: Message, api_user: dict[str, Any] | None = None) -> None:
    lang = _lang(api_user)
    if not await _require_registered(message, api_user, lang):
        return
    await open_settings(message, lang)


@router.message(LocalizedText("main_menu.help"))
@router.message(Command("help"))
async def menu_help(message: Message, api_user: dict[str, Any] | None = None) -> None:
    lang = _lang(api_user)
    settings = get_settings()
    contact = settings.help_contact or t(lang, "help.contact_fallback")
    await message.answer(t(lang, "help.title"))
    await message.answer(t(lang, "help.body", contact=contact))