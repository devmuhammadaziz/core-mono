from __future__ import annotations

import logging
from collections.abc import Awaitable, Callable
from datetime import datetime, timedelta, timezone
from typing import Any

from aiogram import BaseMiddleware
from aiogram.types import TelegramObject

from bot.api_client import ApiClient, ApiError

logger = logging.getLogger(__name__)

Handler = Callable[[TelegramObject, dict[str, Any]], Awaitable[Any]]

_LAST_SEEN_SENT: dict[int, datetime] = {}
_LAST_SEEN_INTERVAL = timedelta(minutes=10)


class UserContextMiddleware(BaseMiddleware):
    def __init__(self, api: ApiClient) -> None:
        self._api = api

    async def __call__(
        self,
        handler: Handler,
        event: TelegramObject,
        data: dict[str, Any],
    ) -> Any:
        user = data.get("event_from_user")
        if user is None or getattr(user, "id", None) is None:
            return await handler(event, data)

        telegram_id = int(user.id)
        api_user: dict[str, Any] | None = None

        try:
            api_user = await self._api.upsert_user(
                telegram_id=telegram_id,
                username=user.username,
                first_name=user.first_name,
                last_name=user.last_name,
            )
        except ApiError as exc:
            logger.warning("upsert_user failed for tg=%s: %s", telegram_id, exc.code)
        except Exception:
            logger.exception("upsert_user unexpected error for tg=%s", telegram_id)

        if api_user is None:
            try:
                api_user = await self._api.get_user(telegram_id)
            except ApiError:
                api_user = None
            except Exception:
                logger.exception("get_user unexpected error for tg=%s", telegram_id)
                api_user = None

        data["api_user"] = api_user

        if api_user and _should_touch_last_seen(telegram_id):
            iso_now = datetime.now(timezone.utc).isoformat()
            try:
                await self._api.patch_user(telegram_id, last_seen_at=iso_now)
                _LAST_SEEN_SENT[telegram_id] = datetime.now(timezone.utc)
            except ApiError as exc:
                logger.debug("lastSeen patch failed for tg=%s: %s", telegram_id, exc.code)
            except Exception:
                logger.exception("lastSeen patch error for tg=%s", telegram_id)

        return await handler(event, data)


def _should_touch_last_seen(telegram_id: int) -> bool:
    prev = _LAST_SEEN_SENT.get(telegram_id)
    if prev is None:
        return True
    return datetime.now(timezone.utc) - prev >= _LAST_SEEN_INTERVAL