from __future__ import annotations

import logging
import re
import time
from typing import Any

from bot.services.clock import utc_iso

logger = logging.getLogger(__name__)

_STEP = re.compile(r"^[a-z0-9_]{1,40}$")
_TYPES = frozenset(
    {
        "start",
        "registered",
        "post_started",
        "post_step",
        "post_abandoned",
        "post_submitted",
        "confirmed",
    }
)
_ACTIVE_TYPES = frozenset({"post_started", "post_step"})
_DONE_TYPES = frozenset({"post_abandoned", "post_submitted"})
_IDLE_SECONDS = 30 * 60
_MAX_BUFFER = 500

_buffer: list[dict[str, Any]] = []
_active: dict[int, tuple[float, str]] = {}


def clean_step(step: str | None) -> str | None:
    if not step:
        return None
    normalized = re.sub(r"[^a-z0-9_]", "", str(step).strip().lower())[:40]
    if _STEP.fullmatch(normalized):
        return normalized
    return None


def emit(event_type: str, telegram_id: int, *, step: str | None = None) -> None:
    try:
        if event_type not in _TYPES or telegram_id <= 0:
            return
        item: dict[str, Any] = {
            "type": event_type,
            "telegramId": int(telegram_id),
            "at": utc_iso(),
        }
        cleaned = clean_step(step)
        if cleaned:
            item["step"] = cleaned
        _buffer.append(item)
        if len(_buffer) > _MAX_BUFFER:
            del _buffer[: len(_buffer) - _MAX_BUFFER]
        _touch(event_type, int(telegram_id), cleaned or "")
    except Exception:
        logger.debug("bot event dropped", exc_info=True)


def reset_events() -> None:
    _buffer.clear()
    _active.clear()


def drain(limit: int = 20) -> list[dict[str, Any]]:
    size = max(1, min(20, limit))
    batch = _buffer[:size]
    del _buffer[:size]
    return batch


def requeue(events: list[dict[str, Any]]) -> None:
    for event in reversed(events):
        _buffer.insert(0, event)
    if len(_buffer) > _MAX_BUFFER:
        del _buffer[: len(_buffer) - _MAX_BUFFER]


def sweep_inactive(now: float | None = None, *, idle_seconds: float = _IDLE_SECONDS) -> None:
    moment = time.monotonic() if now is None else now
    stale = [user_id for user_id, (seen, _) in _active.items() if moment - seen >= idle_seconds]
    for user_id in stale:
        _seen, step = _active.pop(user_id, (0.0, ""))
        emit("post_abandoned", user_id, step=step or None)


async def flush(api: Any) -> None:
    from bot.api_client import ApiError

    while True:
        batch = drain(20)
        if not batch:
            return
        try:
            await api.post_bot_events(batch)
        except ApiError as exc:
            if exc.status >= 500 or exc.status == 429:
                requeue(batch)
            else:
                logger.warning("dropped %s bot events: %s", len(batch), exc.code)
            return
        except Exception:
            requeue(batch)
            logger.warning("bot events flush failed")
            return


async def events_loop(api: Any) -> None:
    import asyncio

    try:
        while True:
            await asyncio.sleep(10)
            sweep_inactive()
            await flush(api)
    except asyncio.CancelledError:
        await flush(api)
        raise


def _touch(event_type: str, telegram_id: int, step: str) -> None:
    if event_type in _ACTIVE_TYPES:
        _active[telegram_id] = (time.monotonic(), step)
    elif event_type in _DONE_TYPES:
        _active.pop(telegram_id, None)
