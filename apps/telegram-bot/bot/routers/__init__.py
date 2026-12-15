from __future__ import annotations

from aiogram import Router

from bot.routers.help import router as help_router
from bot.routers.menu import router as menu_router
from bot.routers.moderation import router as moderation_router
from bot.routers.mylistings import router as mylistings_router
from bot.routers.posting import router as posting_router
from bot.routers.settings import router as settings_router
from bot.routers.start import router as start_router


def get_root_router() -> Router:
    root = Router()
    root.include_router(start_router)
    root.include_router(help_router)
    root.include_router(menu_router)
    root.include_router(posting_router)
    root.include_router(settings_router)
    root.include_router(mylistings_router)
    root.include_router(moderation_router)
    return root