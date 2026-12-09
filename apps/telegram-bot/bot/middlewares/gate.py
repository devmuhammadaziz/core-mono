from __future__ import annotations

import html
import logging
from collections.abc import Awaitable, Callable
from typing import Any, Literal

from aiogram import BaseMiddleware
from aiogram.types import CallbackQuery, Message, TelegramObject, Update

from bot.i18n import t
from bot.services.runtime import current_runtime

logger = logging.getLogger(__name__)

Handler = Callable[[TelegramObject, dict[str, Any]], Awaitable[Any]]
GateDecision = Literal["allow", "maintenance", "blocked", "drop"]


def decide_gate(
    *,
    maintenance: bool,
    is_start: bool,
    blocked: bool,
    already_told: bool,
) -> GateDecision:
    if maintenance:
        return "maintenance" if is_start else "drop"
    if blocked:
        return "drop" if already_told else "blocked"
    return "allow"


class RuntimeGateMiddleware(BaseMiddleware):
    def __init__(self) -> None:
        self._told: set[int] = set()

    async def __call__(
        self,
        handler: Handler,
        event: TelegramObject,
        data: dict[str, Any],
    ) -> Any:
        runtime = await current_runtime()
        api_user = data.get("api_user")
        user = data.get("event_from_user")
        telegram_id = int(user.id) if user is not None and getattr(user, "id", None) is not None else 0
        blocked = bool(isinstance(api_user, dict) and api_user.get("isBlocked"))
        if not blocked and telegram_id:
            self._told.discard(telegram_id)

        decision = decide_gate(
            maintenance=runtime.maintenance_mode,
            is_start=_is_start(event),
            blocked=blocked,
            already_told=telegram_id in self._told,
        )
        if decision == "allow":
            return await handler(event, data)

        lang = _lang(api_user)
        try:
            if decision == "maintenance":
                text = runtime.maintenance_message or t(lang, "maintenance.notice")
                if runtime.maintenance_message:
                    text = html.escape(runtime.maintenance_message)
                await _notify(event, text)
            elif decision == "blocked":
                if telegram_id:
                    self._told.add(telegram_id)
                await _notify(event, t(lang, "user.blocked"))
            else:
                await _silence(event)
        except Exception:
            logger.debug("runtime gate reply failed")
        return None


def _is_start(event: TelegramObject) -> bool:
    message = _message(event)
    text = message.text if message and message.text else ""
    return text.startswith("/start")


def _message(event: TelegramObject) -> Message | None:
    if isinstance(event, Update):
        return event.message
    if isinstance(event, Message):
        return event
    return None


def _lang(api_user: object) -> str:
    if isinstance(api_user, dict) and api_user.get("language") in ("ru", "kk"):
        return str(api_user["language"])
    return "ru"


async def _notify(event: TelegramObject, text: str) -> None:
    if isinstance(event, Update):
        if event.callback_query:
            await event.callback_query.answer(text[:180], show_alert=True)
            if event.callback_query.message:
                await event.callback_query.message.answer(text)
            return
        if event.message:
            await event.message.answer(text)
            return
    if isinstance(event, Message):
        await event.answer(text)
    elif isinstance(event, CallbackQuery):
        await event.answer(text[:180], show_alert=True)
        if event.message:
            await event.message.answer(text)


async def _silence(event: TelegramObject) -> None:
    if isinstance(event, Update) and event.callback_query:
        await event.callback_query.answer()
    elif isinstance(event, CallbackQuery):
        await event.answer()
