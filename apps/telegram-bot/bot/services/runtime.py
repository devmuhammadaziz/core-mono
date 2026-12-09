from __future__ import annotations

import logging
import time
from dataclasses import dataclass
from typing import Any

logger = logging.getLogger(__name__)

_CACHE_SECONDS = 30.0


@dataclass(frozen=True)
class RuntimeSettings:
    maintenance_mode: bool = False
    maintenance_message: str = ""
    posting_enabled: bool = True
    registrations_open: bool = True
    daily_post_limit: int = 5
    max_pending_per_user: int = 3
    telegram_alerts_enabled: bool = True


def parse_runtime(payload: dict[str, Any]) -> RuntimeSettings:
    posting = payload.get("postingEnabled")
    if posting is None:
        posting = payload.get("listingsOpen", True)
    return RuntimeSettings(
        maintenance_mode=bool(payload.get("maintenanceMode")),
        maintenance_message=str(payload.get("maintenanceMessage") or "").strip()[:300],
        posting_enabled=bool(posting),
        registrations_open=bool(payload.get("registrationsOpen", True)),
        daily_post_limit=_bounded_int(payload.get("dailyPostLimit"), default=5, low=1, high=100),
        max_pending_per_user=_bounded_int(payload.get("maxPendingPerUser"), default=3, low=1, high=50),
        telegram_alerts_enabled=bool(payload.get("telegramAlertsEnabled", True)),
    )


class RuntimeCache:
    def __init__(self, api: Any) -> None:
        self._api = api
        self._value = RuntimeSettings()
        self._loaded_at = 0.0

    async def get(self) -> RuntimeSettings:
        now = time.monotonic()
        if self._loaded_at and now - self._loaded_at < _CACHE_SECONDS:
            return self._value
        try:
            payload = await self._api.get_runtime_settings()
            if isinstance(payload, dict):
                self._value = parse_runtime(payload)
        except Exception:
            logger.warning("runtime settings unavailable; using the last cached values")
        self._loaded_at = now
        return self._value


_cache: RuntimeCache | None = None


def init_runtime(api: Any) -> None:
    global _cache
    _cache = RuntimeCache(api)


async def current_runtime() -> RuntimeSettings:
    if _cache is None:
        return RuntimeSettings()
    return await _cache.get()


def _bounded_int(value: object, *, default: int, low: int, high: int) -> int:
    if isinstance(value, bool) or not isinstance(value, int):
        return default
    return min(high, max(low, value))
