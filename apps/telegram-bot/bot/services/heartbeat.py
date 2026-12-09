from __future__ import annotations

import asyncio
import logging
from typing import Any

from bot.services.metrics import heartbeat_body, metrics

logger = logging.getLogger(__name__)


async def heartbeat_loop(api: Any, bot: Any, settings: Any) -> None:
    while True:
        try:
            if metrics.should_probe_chats():
                await _probe_chats(bot, settings)
            await api.heartbeat(heartbeat_body(metrics.snapshot()))
        except asyncio.CancelledError:
            raise
        except Exception:
            logger.exception("heartbeat failed")
        await asyncio.sleep(30)


async def _probe_chats(bot: Any, settings: Any) -> None:
    try:
        me = await bot.get_me()
        member = await bot.get_chat_member(settings.public_channel_id, me.id)
        status = getattr(member, "status", "")
        status_value = str(getattr(status, "value", status))
        metrics.channel_admin = status_value in {"administrator", "creator"}
        metrics.note_telegram_ok()
    except Exception as exc:
        metrics.channel_admin = False
        metrics.note_telegram_error(f"channel: {exc.__class__.__name__}")
        logger.warning("channel admin check failed")

    try:
        await bot.get_chat(settings.admin_chat_id)
        metrics.group_ok = True
        metrics.note_telegram_ok()
    except Exception as exc:
        metrics.group_ok = False
        metrics.note_telegram_error(f"group: {exc.__class__.__name__}")
        logger.warning("admin group check failed")
