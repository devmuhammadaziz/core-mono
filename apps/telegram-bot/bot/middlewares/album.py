from __future__ import annotations

import asyncio
from collections.abc import Awaitable, Callable
from typing import Any

from aiogram import BaseMiddleware
from aiogram.types import Message, TelegramObject, Update

Handler = Callable[[TelegramObject, dict[str, Any]], Awaitable[Any]]


class AlbumMiddleware(BaseMiddleware):
    """Aggregate media-group messages (~1s) and deliver once with album_messages."""

    def __init__(self, latency: float = 1.0) -> None:
        self.latency = latency
        self._album_buffer: dict[str, list[Message]] = {}
        self._album_meta: dict[str, tuple[TelegramObject, dict[str, Any]]] = {}
        self._album_tasks: dict[str, asyncio.Task[None]] = {}

    async def __call__(
        self,
        handler: Handler,
        event: TelegramObject,
        data: dict[str, Any],
    ) -> Any:
        message = _extract_message(event)
        if message is None or not message.media_group_id:
            return await handler(event, data)

        key = f"{message.chat.id}:{message.media_group_id}"
        bucket = self._album_buffer.setdefault(key, [])
        bucket.append(message)
        self._album_meta[key] = (event, data)

        if key not in self._album_tasks:
            self._album_tasks[key] = asyncio.create_task(
                self._flush(key, handler),
            )
        return None

    async def _flush(self, key: str, handler: Handler) -> None:
        await asyncio.sleep(self.latency)
        messages = self._album_buffer.pop(key, [])
        meta = self._album_meta.pop(key, None)
        self._album_tasks.pop(key, None)
        if not messages or meta is None:
            return
        event, data = meta
        messages.sort(key=lambda m: m.message_id)
        album_data = {**data, "album_messages": messages}
        await handler(event, album_data)


def _extract_message(event: TelegramObject) -> Message | None:
    if isinstance(event, Message):
        return event
    if isinstance(event, Update) and event.message:
        return event.message
    return None
