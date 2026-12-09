"""Bot message handlers."""

from aiogram import Router

from .start import router as start_router


def get_root_router() -> Router:
    root = Router()
    root.include_router(start_router)
    return root
