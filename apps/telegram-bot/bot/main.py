from __future__ import annotations

import asyncio
import logging
import sys

from aiogram import Bot, Dispatcher
from aiogram.client.default import DefaultBotProperties
from aiogram.enums import ParseMode
from aiogram.fsm.storage.memory import MemoryStorage
from aiogram.fsm.storage.redis import RedisStorage

from bot.api_client import ApiClient
from bot.config import get_settings
from bot.middlewares import (
    AlbumMiddleware,
    ErrorsMiddleware,
    ThrottleMiddleware,
    UserContextMiddleware,
)
from bot.middlewares.gate import RuntimeGateMiddleware
from bot.routers import get_root_router
from bot.routers.jobs import jobs_loop
from bot.routers.start import setup_bot_commands
from bot.services.events import events_loop
from bot.services.heartbeat import heartbeat_loop
from bot.services.metrics import metrics
from bot.services.runtime import init_runtime

logger = logging.getLogger(__name__)


def _build_storage():
    settings = get_settings()
    if settings.redis_url:
        try:
            from redis.asyncio import Redis

            redis = Redis.from_url(settings.redis_url)
            return RedisStorage(redis=redis)
        except Exception:
            logger.exception("REDIS_URL set but Redis storage failed; using memory")
    return MemoryStorage()


async def run() -> None:
    # Quiet by default — only warnings/errors. No heartbeat/jobs noise.
    logging.basicConfig(
        level=logging.WARNING,
        format="%(asctime)s | %(levelname)s | %(name)s | %(message)s",
        stream=sys.stdout,
        force=True,
    )
    for noisy in ("httpx", "httpcore", "aiogram", "aiogram.event", "aiogram.dispatcher"):
        logging.getLogger(noisy).setLevel(logging.ERROR)

    settings = get_settings()
    api = ApiClient(
        settings.api_base_url,
        settings.service_token,
        internal_api_key=settings.internal_api_key,
    )

    bot = Bot(
        token=settings.bot_token,
        default=DefaultBotProperties(parse_mode=ParseMode.HTML),
    )
    storage = _build_storage()
    dp = Dispatcher(storage=storage)
    metrics.fsm_storage = "redis" if storage.__class__.__name__ == "RedisStorage" else "memory"
    init_runtime(api)

    dp["api"] = api
    dp["settings"] = settings

    dp.update.middleware(ErrorsMiddleware())
    # Album before throttle so media-group bursts are buffered, not dropped.
    dp.update.middleware(AlbumMiddleware())
    dp.update.middleware(ThrottleMiddleware())
    dp.update.middleware(UserContextMiddleware(api))
    dp.update.middleware(RuntimeGateMiddleware())

    dp.include_router(get_root_router())

    await setup_bot_commands(bot)
    metrics.polling_ok = True
    background = [
        asyncio.create_task(heartbeat_loop(api, bot, settings), name="heartbeat"),
        asyncio.create_task(events_loop(api), name="events"),
        asyncio.create_task(jobs_loop(bot, api, settings), name="jobs"),
    ]
    me = await bot.get_me()
    print(f"Telegram bot @{me.username} running successfully", flush=True)
    try:
        await dp.start_polling(bot, api=api, settings=settings)
    finally:
        metrics.polling_ok = False
        for task in background:
            task.cancel()
        await asyncio.gather(*background, return_exceptions=True)
        await api.aclose()


def main() -> None:
    asyncio.run(run())


if __name__ == "__main__":
    main()