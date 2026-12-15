from __future__ import annotations

from enum import Enum
from functools import lru_cache
from pathlib import Path
from typing import Literal

from pydantic import Field, field_validator
from pydantic_settings import BaseSettings, SettingsConfigDict

_ROOT = Path(__file__).resolve().parent.parent
_ENV_FILE = _ROOT / ".env"


class AlbumButtonMode(str, Enum):
    FOOTER_LINK = "footer_link"
    EXTRA_MESSAGE = "extra_message"


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=str(_ENV_FILE),
        env_file_encoding="utf-8",
        extra="ignore",
        populate_by_name=True,
    )

    bot_token: str = Field(validation_alias="BOT_TOKEN")
    bot_username: str = Field(default="jaylakz_bot", validation_alias="BOT_USERNAME")
    api_base_url: str = Field(
        default="http://localhost:8000",
        validation_alias="API_BASE_URL",
    )
    service_token: str = Field(validation_alias="SERVICE_TOKEN")
    internal_api_key: str | None = Field(default=None, validation_alias="INTERNAL_API_KEY")
    admin_chat_id: int = Field(validation_alias="ADMIN_CHAT_ID")
    public_channel_id: int = Field(validation_alias="PUBLIC_CHANNEL_ID")
    admin_telegram_ids: tuple[int, ...] = Field(
        default_factory=tuple,
        validation_alias="ADMIN_TELEGRAM_IDS",
    )
    channel_post_lang: Literal["ru", "kk"] = Field(
        default="ru",
        validation_alias="CHANNEL_POST_LANG",
    )
    album_button_mode: AlbumButtonMode = Field(
        default=AlbumButtonMode.FOOTER_LINK,
        validation_alias="ALBUM_BUTTON_MODE",
    )
    daily_post_limit: int = Field(default=5, validation_alias="DAILY_POST_LIMIT")
    max_pending_per_user: int = Field(
        default=3,
        validation_alias="MAX_PENDING_PER_USER",
    )
    redis_url: str | None = Field(default=None, validation_alias="REDIS_URL")
    help_contact: str | None = Field(default=None, validation_alias="HELP_CONTACT")

    @field_validator("bot_token")
    @classmethod
    def validate_bot_token(cls, value: str) -> str:
        token = value.strip()
        if not token or token.startswith("1234567890"):
            raise ValueError(
                "BOT_TOKEN is missing or still a placeholder. "
                "Set it in apps/telegram-bot/.env"
            )
        return token

    @field_validator("api_base_url")
    @classmethod
    def strip_api_base(cls, value: str) -> str:
        return value.strip().rstrip("/")

    @field_validator("service_token")
    @classmethod
    def validate_service_token(cls, value: str) -> str:
        token = value.strip()
        if not token or token.upper() in {"CHANGE_ME", "REPLACE_ME"}:
            raise ValueError("SERVICE_TOKEN is missing or still a placeholder.")
        return token

    @field_validator("admin_telegram_ids", mode="before")
    @classmethod
    def parse_admin_ids(cls, value: object) -> tuple[int, ...]:
        if value is None or value == "":
            return ()
        if isinstance(value, (list, tuple)):
            return tuple(int(v) for v in value)
        text = str(value).strip()
        if not text:
            return ()
        parts = [p.strip() for p in text.split(",") if p.strip()]
        return tuple(int(p) for p in parts)

    @field_validator("daily_post_limit", "max_pending_per_user")
    @classmethod
    def positive_limits(cls, value: int) -> int:
        if value < 1:
            raise ValueError("Limit must be at least 1")
        return value


@lru_cache(maxsize=1)
def get_settings() -> Settings:
    return Settings()