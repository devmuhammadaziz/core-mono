from __future__ import annotations

import time
from collections import deque
from dataclasses import dataclass
from datetime import datetime, timezone

from bot.services.clock import utc_iso

BOT_VERSION = "0.1.0"
_WINDOW_SECONDS = 60.0


@dataclass(frozen=True)
class HeartbeatView:
    version: str
    started_at: str
    polling_ok: bool
    last_update_at: str | None
    updates_last_minute: int
    errors_last_minute: int
    api_latency_avg_ms: float
    job_queue_depth: int
    last_telegram_ok_at: str | None
    last_telegram_error: str | None
    channel_admin: bool
    group_ok: bool
    fsm_storage: str


class BotMetrics:
    def __init__(self) -> None:
        self.started_at = datetime.now(timezone.utc)
        self.polling_ok = False
        self.fsm_storage = "memory"
        self.channel_admin = False
        self.group_ok = False
        self.job_queue_depth = 0
        self._last_update_at: datetime | None = None
        self._last_telegram_ok_at: datetime | None = None
        self._last_telegram_error: str | None = None
        self._chat_probe_at = 0.0
        self._updates: deque[float] = deque()
        self._errors: deque[float] = deque()
        self._latencies: deque[tuple[float, float]] = deque()

    def record_update(self) -> None:
        now = time.monotonic()
        self._updates.append(now)
        moment = datetime.now(timezone.utc)
        self._last_update_at = moment
        self._last_telegram_ok_at = moment

    def record_error(self, message: str | None = None, *, telegram: bool = False) -> None:
        self._errors.append(time.monotonic())
        if telegram and message:
            self._last_telegram_error = _clip(message)

    def note_telegram_ok(self) -> None:
        self._last_telegram_ok_at = datetime.now(timezone.utc)

    def note_telegram_error(self, message: str) -> None:
        self._last_telegram_error = _clip(message)
        self._errors.append(time.monotonic())

    def record_api_latency(self, elapsed_ms: float) -> None:
        if elapsed_ms < 0:
            return
        self._latencies.append((time.monotonic(), min(elapsed_ms, 600_000)))

    def set_job_depth(self, depth: int) -> None:
        self.job_queue_depth = max(0, min(1_000_000, int(depth)))

    def should_probe_chats(self, *, every_seconds: float = 300) -> bool:
        now = time.monotonic()
        if self._chat_probe_at and now - self._chat_probe_at < every_seconds:
            return False
        self._chat_probe_at = now
        return True

    def snapshot(self) -> HeartbeatView:
        now = time.monotonic()
        self._prune(now)
        latency = 0.0
        if self._latencies:
            latency = round(sum(item[1] for item in self._latencies) / len(self._latencies), 1)
        storage = self.fsm_storage if self.fsm_storage in {"memory", "redis"} else "memory"
        return HeartbeatView(
            version=BOT_VERSION,
            started_at=utc_iso(self.started_at),
            polling_ok=self.polling_ok,
            last_update_at=utc_iso(self._last_update_at) if self._last_update_at else None,
            updates_last_minute=len(self._updates),
            errors_last_minute=len(self._errors),
            api_latency_avg_ms=latency,
            job_queue_depth=self.job_queue_depth,
            last_telegram_ok_at=utc_iso(self._last_telegram_ok_at) if self._last_telegram_ok_at else None,
            last_telegram_error=self._last_telegram_error,
            channel_admin=self.channel_admin,
            group_ok=self.group_ok,
            fsm_storage=storage,
        )

    def _prune(self, now: float) -> None:
        cutoff = now - _WINDOW_SECONDS
        while self._updates and self._updates[0] < cutoff:
            self._updates.popleft()
        while self._errors and self._errors[0] < cutoff:
            self._errors.popleft()
        while self._latencies and self._latencies[0][0] < cutoff:
            self._latencies.popleft()


def _clip(message: str) -> str:
    return message.replace("\r", " ").replace("\n", " ").replace("\x00", " ").strip()[:300]


def heartbeat_body(view: HeartbeatView) -> dict[str, object]:
    body: dict[str, object] = {
        "version": view.version,
        "startedAt": view.started_at,
        "pollingOk": view.polling_ok,
        "lastUpdateAt": view.last_update_at,
        "updatesLastMinute": view.updates_last_minute,
        "errorsLastMinute": view.errors_last_minute,
        "apiLatencyAvgMs": view.api_latency_avg_ms,
        "jobQueueDepth": view.job_queue_depth,
        "lastTelegramOkAt": view.last_telegram_ok_at,
        "channelAdmin": view.channel_admin,
        "groupOk": view.group_ok,
        "fsmStorage": view.fsm_storage,
    }
    if view.last_telegram_error:
        body["lastTelegramError"] = view.last_telegram_error
    return body


metrics = BotMetrics()
