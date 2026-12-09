from __future__ import annotations

import time
from collections.abc import Awaitable, Callable
from typing import Any

from aiogram import BaseMiddleware
from aiogram.types import TelegramObject, Update

Handler = Callable[[TelegramObject, dict[str, Any]], Awaitable[Any]]


class ThrottleMiddleware(BaseMiddleware):
    def __init__(self, rate_limit_seconds: float = 0.7) -> None:
        self.rate_limit_seconds = rate_limit_seconds
        self._last_seen: dict[int, float] = {}

    async def __call__(
        self,
        handler: Handler,
        event: TelegramObject,
        data: dict[str, Any],
    ) -> Any:
        user = data.get("event_from_user")
        if user is None or getattr(user, "id", None) is None:
            return await handler(event, data)

        # Never throttle media albums — photos arrive as a rapid burst.
        if isinstance(event, Update) and event.message and event.message.media_group_id:
            return await handler(event, data)

        now = time.monotonic()
        user_id = int(user.id)
        prev = self._last_seen.get(user_id)
        if prev is not None and now - prev < self.rate_limit_seconds:
            if isinstance(event, Update) and event.callback_query:
                await event.callback_query.answer()
            return None

        self._last_seen[user_id] = now
        return await handler(event, data)