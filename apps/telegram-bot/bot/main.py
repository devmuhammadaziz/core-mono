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
from bot.routers import get_root_router
from bot.routers.start import setup_bot_commands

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
    logging.basicConfig(
        level=logging.INFO,
        format="%(asctime)s | %(levelname)s | %(name)s | %(message)s",
        stream=sys.stdout,
    )

    settings = get_settings()
    api = ApiClient(settings.api_base_url, settings.service_token)

    bot = Bot(
        token=settings.bot_token,
        default=DefaultBotProperties(parse_mode=ParseMode.HTML),
    )
    storage = _build_storage()
    dp = Dispatcher(storage=storage)

    dp["api"] = api
    dp["settings"] = settings

    dp.update.middleware(ErrorsMiddleware())
    # Album before throttle so media-group bursts are buffered, not dropped.
    dp.update.middleware(AlbumMiddleware())
    dp.update.middleware(ThrottleMiddleware())
    dp.update.middleware(UserContextMiddleware(api))

    dp.include_router(get_root_router())

    await setup_bot_commands(bot)
    logger.info("Jayla Telegram bot polling started")
    try:
        await dp.start_polling(bot, api=api, settings=settings)
    finally:
        await api.aclose()


def main() -> None:
    asyncio.run(run())


if __name__ == "__main__":
    main()