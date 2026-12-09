from __future__ import annotations

import os
from dataclasses import dataclass
from pathlib import Path

from dotenv import load_dotenv

ROOT_DIR = Path(__file__).resolve().parent.parent
load_dotenv(ROOT_DIR / ".env")


@dataclass(frozen=True, slots=True)
class Settings:
    bot_token: str
    api_base_url: str


def get_settings() -> Settings:
    token = os.getenv("BOT_TOKEN", "").strip()
    if not token or token.startswith("1234567890"):
        raise RuntimeError(
            "BOT_TOKEN is missing or still a placeholder. "
            "Set it in apps/telegram-bot/.env"
        )

    return Settings(
        bot_token=token,
        api_base_url=os.getenv("API_BASE_URL", "http://localhost:8000").rstrip("/"),
    )
