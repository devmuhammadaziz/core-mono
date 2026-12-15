from __future__ import annotations

import asyncio
import io
import logging
from typing import Any

logger = logging.getLogger(__name__)

_MAX_EDGE = 2000
_MAX_BYTES = 8 * 1024 * 1024
_tasks: set[asyncio.Task[None]] = set()


def reencode_jpeg(raw: bytes, *, max_edge: int = _MAX_EDGE) -> bytes:
    """Re-encode a Telegram photo or document: strip EXIF, JPEG, longest side <= max_edge."""
    from PIL import Image, ImageOps

    with Image.open(io.BytesIO(raw)) as image:
        image = ImageOps.exif_transpose(image) or image
        if image.mode != "RGB":
            image = image.convert("RGB")
        image.thumbnail((max_edge, max_edge), Image.Resampling.LANCZOS)
        image.info.pop("exif", None)
        quality = 85
        encoded = b""
        while quality >= 50:
            buffer = io.BytesIO()
            image.save(buffer, format="JPEG", quality=quality, optimize=True, exif=b"")
            encoded = buffer.getvalue()
            if len(encoded) <= _MAX_BYTES:
                return encoded
            quality -= 10
        return encoded


def schedule_mirror(bot: Any, api: Any, listing: dict[str, Any]) -> None:
    """Upload Telegram photos to R2 after approve — only so the website can show them.

    Channel publish uses Telegram file_ids and does not need R2.
    """
    task = asyncio.create_task(mirror_listing_photos(bot, api, listing))
    _tasks.add(task)
    task.add_done_callback(_tasks.discard)


async def mirror_listing_photos(bot: Any, api: Any, listing: dict[str, Any]) -> None:
    listing_id = str(listing.get("id") or "")
    photos = listing.get("photos") or []
    telegram_user_id = listing.get("authorTelegramId")
    if not listing_id or not isinstance(photos, list):
        return
    for index, photo in enumerate(photos):
        if index > 11 or not isinstance(photo, dict):
            continue
        url = str(photo.get("url") or "")
        if url.startswith("http://") or url.startswith("https://"):
            # Already on R2
            continue
        file_id = photo.get("tgFileId") or photo.get("tg_file_id")
        if not isinstance(file_id, str) or not file_id:
            continue
        try:
            encoded = await _download_jpeg(bot, file_id)
            if not encoded:
                continue
            await api.upload_internal_media(
                encoded,
                listing_id=listing_id,
                index=index,
                telegram_user_id=int(telegram_user_id) if telegram_user_id is not None else None,
                owner_user_id=str(listing.get("authorId") or "") or None,
            )
        except Exception:
            logger.exception("photo mirror failed for listing %s index %s", listing_id, index)


async def _download_jpeg(bot: Any, file_id: str) -> bytes | None:
    tg_file = await bot.get_file(file_id)
    file_path = getattr(tg_file, "file_path", None)
    if not isinstance(file_path, str) or not file_path:
        return None
    downloaded = await bot.download_file(file_path)
    if downloaded is None:
        return None
    raw = downloaded.read() if hasattr(downloaded, "read") else bytes(downloaded)
    if not raw or len(raw) > 20 * 1024 * 1024:
        return None
    return reencode_jpeg(raw)
