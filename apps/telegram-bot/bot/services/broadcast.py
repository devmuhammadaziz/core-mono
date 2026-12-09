from __future__ import annotations

import asyncio
import logging
import time
from typing import Any

from bot.api_client import ApiError

logger = logging.getLogger(__name__)

PER_SECOND = 20


class SendRate:
    def __init__(self, per_second: float = PER_SECOND) -> None:
        self._gap = 1.0 / per_second
        self._next = 0.0

    async def wait(self) -> None:
        now = time.monotonic()
        delay = self._next - now
        if delay > 0:
            await asyncio.sleep(delay)
        self._next = max(self._next, time.monotonic()) + self._gap


def is_bot_blocked(exc: BaseException) -> bool:
    if exc.__class__.__name__ == "TelegramForbiddenError":
        return True
    text = str(exc).lower()
    return "bot was blocked" in text or "user is deactivated" in text


def retry_after_seconds(exc: BaseException) -> int | None:
    if exc.__class__.__name__ != "TelegramRetryAfter":
        return None
    value = getattr(exc, "retry_after", None)
    if isinstance(value, (int, float)) and not isinstance(value, bool) and value >= 0:
        return min(120, int(value))
    return None


async def deliver_broadcast(bot: Any, api: Any, job_type: str, payload: dict[str, Any]) -> None:
    broadcast_id = str(payload.get("broadcastId") or "")
    if not broadcast_id:
        raise RuntimeError("broadcastId missing")
    broadcast = await api.get_broadcast(broadcast_id)
    if broadcast.get("status") == "cancelled":
        return
    body = str(broadcast.get("bodyHtml") or "")
    if not body.strip():
        raise RuntimeError("broadcast body is empty")

    if job_type == "broadcast_test":
        telegram_id = _telegram_id(payload.get("telegramId"))
        if telegram_id is None:
            raise RuntimeError("telegramId missing")
        await _send_one(bot, api, telegram_id, body)
        return

    if broadcast.get("status") != "sending":
        return

    rate = SendRate()
    sent = 0
    failed = 0
    delivered = 0

    async def flush(*, done: bool) -> bool:
        nonlocal sent, failed
        if sent == 0 and failed == 0 and not done:
            return True
        try:
            await api.post_broadcast_progress(
                broadcast_id,
                sent_delta=sent,
                failed_delta=failed,
                done=done,
            )
        except ApiError as exc:
            if exc.status == 409:
                sent = 0
                failed = 0
                return False
            raise
        sent = 0
        failed = 0
        return True

    async for telegram_id in _recipients(api, broadcast_id):
        if delivered and delivered % 50 == 0:
            current = await api.get_broadcast(broadcast_id)
            if current.get("status") != "sending":
                await flush(done=False)
                return
        outcome = await _send_one(bot, api, telegram_id, body, rate)
        delivered += 1
        if outcome == "sent":
            sent += 1
        else:
            failed += 1
        if sent + failed >= 20 and not await flush(done=False):
            return

    await flush(done=True)


async def _recipients(api: Any, broadcast_id: str):
    cursor: str | None = None
    while True:
        page = await api.get_broadcast_recipients(broadcast_id, cursor=cursor, limit=50)
        rows = page.get("data") if isinstance(page, dict) else None
        if not isinstance(rows, list) or not rows:
            return
        for row in rows:
            if not isinstance(row, dict):
                continue
            telegram_id = _telegram_id(row.get("telegramId"))
            if telegram_id is not None:
                yield telegram_id
        cursor = page.get("nextCursor") if isinstance(page, dict) else None
        if not isinstance(cursor, str) or not cursor:
            return


async def _send_one(
    bot: Any,
    api: Any,
    telegram_id: int,
    body: str,
    rate: SendRate | None = None,
) -> str:
    try:
        await _send(bot, telegram_id, body, rate)
        return "sent"
    except Exception as exc:
        waited = retry_after_seconds(exc)
        if waited is None:
            if is_bot_blocked(exc):
                await api.mark_bot_blocked(telegram_id)
            else:
                logger.warning("broadcast to %s failed: %s", telegram_id, exc.__class__.__name__)
            return "failed"
        await asyncio.sleep(waited)
        try:
            await _send(bot, telegram_id, body, rate)
            return "sent"
        except Exception as again:
            if is_bot_blocked(again):
                await api.mark_bot_blocked(telegram_id)
            logger.warning("broadcast retry to %s failed: %s", telegram_id, again.__class__.__name__)
            return "failed"


async def _send(bot: Any, telegram_id: int, body: str, rate: SendRate | None) -> None:
    if rate is not None:
        await rate.wait()
    await bot.send_message(telegram_id, body)


def _telegram_id(value: object) -> int | None:
    if isinstance(value, bool):
        return None
    if isinstance(value, int) and value > 0:
        return value
    if isinstance(value, float) and value.is_integer() and value > 0:
        return int(value)
    if isinstance(value, str) and value.isdigit():
        return int(value)
    return None
