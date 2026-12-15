from __future__ import annotations

import logging
from typing import Any

from aiogram import F, Router
from aiogram.filters import Command
from aiogram.fsm.context import FSMContext
from aiogram.fsm.state import State, StatesGroup
from aiogram.types import KeyboardButton, Message, ReplyKeyboardMarkup

from bot.filters import LocalizedText
from bot.i18n import t
from bot.keyboards import main_menu_keyboard

logger = logging.getLogger(__name__)

router = Router(name="help")


class HelpFSM(StatesGroup):
    awaiting = State()


def _lang(api_user: dict[str, Any] | None) -> str:
    if isinstance(api_user, dict) and api_user.get("language") in ("ru", "kk"):
        return str(api_user["language"])
    return "ru"


def _cancel_keyboard(lang: str) -> ReplyKeyboardMarkup:
    return ReplyKeyboardMarkup(
        keyboard=[[KeyboardButton(text=t(lang, "nav.cancel"))]],
        resize_keyboard=True,
        one_time_keyboard=True,
    )


def _display_name(api_user: dict[str, Any] | None, message: Message) -> str | None:
    if isinstance(api_user, dict):
        for key in ("name", "firstName"):
            value = api_user.get(key)
            if isinstance(value, str) and value.strip():
                return value.strip()[:120]
    user = message.from_user
    if user and user.full_name:
        return user.full_name[:120]
    return None


@router.message(LocalizedText("main_menu.help"))
@router.message(Command("help"))
async def menu_help(
    message: Message,
    state: FSMContext,
    api_user: dict[str, Any] | None = None,
) -> None:
    lang = _lang(api_user)
    await state.set_state(HelpFSM.awaiting)
    await message.answer(t(lang, "help.title"))
    await message.answer(t(lang, "help.prompt"), reply_markup=_cancel_keyboard(lang))


@router.message(HelpFSM.awaiting, LocalizedText("nav.cancel"))
async def help_cancel(
    message: Message,
    state: FSMContext,
    api_user: dict[str, Any] | None = None,
) -> None:
    lang = _lang(api_user)
    await state.clear()
    await message.answer(t(lang, "help.cancelled"), reply_markup=main_menu_keyboard(lang))


@router.message(HelpFSM.awaiting, F.text)
async def help_message(
    message: Message,
    state: FSMContext,
    api: Any,
    api_user: dict[str, Any] | None = None,
) -> None:
    lang = _lang(api_user)
    text = (message.text or "").strip()
    if len(text) < 5:
        await message.answer(t(lang, "help.too_short"))
        return
    if len(text) > 1000:
        await message.answer(t(lang, "help.too_long"))
        return

    user = message.from_user
    if user is None:
        await message.answer(t(lang, "error.api.unavailable"), reply_markup=main_menu_keyboard(lang))
        await state.clear()
        return

    phone = None
    user_id = None
    if isinstance(api_user, dict):
        raw_phone = api_user.get("phone")
        if isinstance(raw_phone, str) and raw_phone.strip():
            phone = raw_phone.strip()[:20]
        raw_id = api_user.get("id")
        if isinstance(raw_id, str) and len(raw_id) == 24:
            user_id = raw_id

    try:
        await api.create_support(
            telegram_id=user.id,
            telegram_chat_id=message.chat.id,
            telegram_username=user.username,
            user_id=user_id,
            phone=phone,
            name=_display_name(api_user, message),
            reason="bot_help",
            message=text,
        )
    except Exception:
        logger.exception("support create failed for tg=%s", user.id)
        await message.answer(t(lang, "help.send_failed"), reply_markup=main_menu_keyboard(lang))
        await state.clear()
        return

    await state.clear()
    await message.answer(t(lang, "help.sent"), reply_markup=main_menu_keyboard(lang))


@router.message(HelpFSM.awaiting)
async def help_non_text(message: Message, api_user: dict[str, Any] | None = None) -> None:
    lang = _lang(api_user)
    await message.answer(t(lang, "help.need_text"), reply_markup=_cancel_keyboard(lang))
