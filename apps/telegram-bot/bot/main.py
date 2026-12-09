from __future__ import annotations

import asyncio
import logging

from aiogram import Bot, Dispatcher
from aiogram.client.default import DefaultBotProperties
from aiogram.enums import ParseMode

from bot.config import get_settings
from bot.handlers import get_root_router
from bot.services.api_client import ApiClient


async def run() -> None:
    logging.basicConfig(
        level=logging.INFO,
        format="%(asctime)s | %(levelname)s | %(name)s | %(message)s",
    )

    settings = get_settings()
    api = ApiClient(settings.api_base_url)

    try:
        health = await api.health()
        logging.info("API health: %s", health)
    except Exception as exc:  # noqa: BLE001 — soft dependency at boot
        logging.warning("API unreachable at %s (%s)", settings.api_base_url, exc)

    bot = Bot(
        token=settings.bot_token,
        default=DefaultBotProperties(parse_mode=ParseMode.HTML),
    )
    dp = Dispatcher()
    dp.include_router(get_root_router())

    logging.info("Starting Telegram bot polling…")
    await dp.start_polling(bot)


def main() -> None:
    asyncio.run(run())


if __name__ == "__main__":
    main()
