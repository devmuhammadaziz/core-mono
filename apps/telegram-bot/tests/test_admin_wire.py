from __future__ import annotations

import io
import time

from PIL import Image

from bot.middlewares.gate import decide_gate
from bot.services.events import clean_step, drain, emit, reset_events, sweep_inactive
from bot.services.metrics import BotMetrics, heartbeat_body
from bot.services.photos import reencode_jpeg
from bot.services.runtime import parse_runtime
import bot.services.events as events


def test_clean_step_keeps_engine_keys() -> None:
    assert clean_step("Photos") == "photos"
    assert clean_step("area_total") == "area_total"
    assert clean_step("!!!") is None


def test_event_buffer_flushes_in_batches_of_20() -> None:
    reset_events()
    try:
        for index in range(25):
            emit("post_step", 1000 + index, step="city")
        assert len(drain()) == 20
        assert len(drain()) == 5
        assert drain() == []
    finally:
        reset_events()


def test_inactivity_emits_post_abandoned() -> None:
    reset_events()
    try:
        events._active[42] = (time.monotonic() - 4000, "photos")
        sweep_inactive()
        batch = drain()
        assert len(batch) == 1
        assert batch[0]["type"] == "post_abandoned"
        assert batch[0]["telegramId"] == 42
        assert batch[0]["step"] == "photos"
        assert 42 not in events._active
    finally:
        reset_events()


def test_runtime_posting_flag() -> None:
    parsed = parse_runtime({"listingsOpen": False, "maintenanceMode": True, "maintenanceMessage": " back soon "})
    assert parsed.posting_enabled is False
    assert parsed.maintenance_mode is True
    assert parsed.maintenance_message == "back soon"
    explicit = parse_runtime({"postingEnabled": True, "listingsOpen": False})
    assert explicit.posting_enabled is True


def test_gate_allows_only_start_during_maintenance() -> None:
    assert decide_gate(maintenance=True, is_start=True, blocked=False, already_told=False) == "maintenance"
    assert decide_gate(maintenance=True, is_start=False, blocked=True, already_told=False) == "drop"
    assert decide_gate(maintenance=False, is_start=False, blocked=True, already_told=False) == "blocked"
    assert decide_gate(maintenance=False, is_start=False, blocked=True, already_told=True) == "drop"
    assert decide_gate(maintenance=False, is_start=True, blocked=False, already_told=False) == "allow"


def test_heartbeat_body_matches_api_shape() -> None:
    probe = BotMetrics()
    probe.polling_ok = True
    probe.fsm_storage = "memory"
    probe.record_api_latency(12.5)
    body = heartbeat_body(probe.snapshot())
    assert body["version"]
    assert body["pollingOk"] is True
    assert body["fsmStorage"] == "memory"
    assert body["lastUpdateAt"] is None
    assert isinstance(body["updatesLastMinute"], int)
    assert isinstance(body["jobQueueDepth"], int)
    assert body["apiLatencyAvgMs"] == 12.5


def test_reencode_strips_exif_and_limits_edge() -> None:
    image = Image.new("RGB", (2400, 1800), (12, 40, 80))
    exif = Image.Exif()
    exif[0x010F] = "TestCam"
    raw = io.BytesIO()
    image.save(raw, format="JPEG", exif=exif.tobytes())
    encoded = reencode_jpeg(raw.getvalue())
    with Image.open(io.BytesIO(encoded)) as result:
        assert result.format == "JPEG"
        assert max(result.size) <= 2000
        assert 0x010F not in result.getexif()
