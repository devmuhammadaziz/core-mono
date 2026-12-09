from __future__ import annotations

import logging
from collections.abc import Awaitable, Callable
from typing import Any

from aiogram import BaseMiddleware
from aiogram.types import CallbackQuery, Message, TelegramObject, Update

from bot.api_client import ApiError
from bot.i18n import t
from bot.services.metrics import metrics

logger = logging.getLogger(__name__)

Handler = Callable[[TelegramObject, dict[str, Any]], Awaitable[Any]]


class ErrorsMiddleware(BaseMiddleware):
    async def __call__(
        self,
        handler: Handler,
        event: TelegramObject,
        data: dict[str, Any],
    ) -> Any:
        lang = _resolve_lang(data)
        metrics.record_update()
        try:
            return await handler(event, data)
        except ApiError as exc:
            metrics.record_error()
            logger.warning("API error in handler: %s (%s)", exc.code, exc.status)
            await _reply_friendly(event, lang, "error.api.unavailable")
            return None
        except Exception as exc:
            metrics.record_error(f"{exc.__class__.__name__}: {exc}", telegram=True)
            logger.exception("Unhandled error in update handler")
            await _reply_friendly(event, lang, "error.generic")
            return None


def _resolve_lang(data: dict[str, Any]) -> str:
    api_user = data.get("api_user")
    if isinstance(api_user, dict):
        language = api_user.get("language")
        if language in ("ru", "kk"):
            return language
    return "ru"


async def _reply_friendly(event: TelegramObject, lang: str, key: str) -> None:
    text = t(lang, key)
    if isinstance(event, Update):
        if event.callback_query:
            await event.callback_query.answer(text, show_alert=True)
            if event.callback_query.message:
                await event.callback_query.message.answer(text)
            return
        if event.message:
            await event.message.answer(text)
            return
    if isinstance(event, Message):
        await event.answer(text)
    elif isinstance(event, CallbackQuery):
        await event.answer(text, show_alert=True)
        if event.message:
            await event.message.answer(text)