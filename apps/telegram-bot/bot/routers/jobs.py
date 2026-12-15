from __future__ import annotations

import asyncio
import html
import logging
import re
from typing import Any

from aiogram import Bot
from aiogram.types import InlineKeyboardButton, InlineKeyboardMarkup

from bot.api_client import ApiClient, ApiError
from bot.config import Settings
from bot.flows.draft_codec import listing_to_draft
from bot.i18n import t
from bot.render.post import build_post_html
from bot.render.publish import publish_listing
from bot.services.photos import schedule_mirror
from bot.services.broadcast import deliver_broadcast, is_bot_blocked, retry_after_seconds
from bot.services.metrics import metrics
from bot.services.moderation_ref import ref_from_listing

logger = logging.getLogger(__name__)

WORKER_ID = "jayla-bot"
_POLL_SECONDS = 3


class JobFail(Exception):
    def __init__(self, message: str, *, retry: bool) -> None:
        super().__init__(message)
        self.retry = retry


async def jobs_loop(bot: Bot, api: ApiClient, settings: Settings) -> None:
    await asyncio.sleep(1)
    while True:
        try:
            await poll_once(bot, api, settings)
        except asyncio.CancelledError:
            raise
        except ApiError as exc:
            # API restart / brief downtime — one line, no stack dump every 3s
            if exc.code == "NETWORK_ERROR":
                logger.warning("job poll: API unreachable at %s", settings.api_base_url)
            else:
                logger.warning("job poll failed: %s %s", exc.code, exc.message)
        except Exception:
            logger.exception("job poll failed")
        await asyncio.sleep(_POLL_SECONDS)


async def poll_once(bot: Bot, api: ApiClient, settings: Settings) -> None:
    jobs = await api.claim_jobs(WORKER_ID, max_jobs=1)
    metrics.set_job_depth(len(jobs))
    try:
        for job in jobs:
            await _run_job(bot, api, settings, job)
    finally:
        metrics.set_job_depth(0)


async def _run_job(bot: Bot, api: ApiClient, settings: Settings, job: dict[str, Any]) -> None:
    job_id = str(job.get("id") or "")
    job_type = str(job.get("type") or "")
    payload = job.get("payload") if isinstance(job.get("payload"), dict) else {}
    if not job_id:
        return
    try:
        await _dispatch(bot, api, settings, job_type, payload)
    except JobFail as exc:
        await _fail(api, job_id, str(exc), retry=exc.retry)
        return
    except RuntimeError as exc:
        await _fail(api, job_id, str(exc), retry=False)
        return
    except ApiError as exc:
        await _fail(api, job_id, exc.code, retry=exc.status >= 500 or exc.status == 429)
        return
    except Exception as exc:
        logger.exception("job %s failed", job_type)
        await _fail(api, job_id, exc.__class__.__name__, retry=True)
        return
    try:
        await api.complete_job(job_id, WORKER_ID)
    except Exception:
        logger.exception("could not complete job %s", job_id)


async def _dispatch(
    bot: Bot,
    api: ApiClient,
    settings: Settings,
    job_type: str,
    payload: dict[str, Any],
) -> None:
    if job_type == "publish_listing":
        await _publish(bot, api, settings, payload)
        return
    if job_type == "reject_listing":
        await _reject(bot, api, payload)
        return
    if job_type == "notify_user":
        await _notify(bot, api, payload)
        return
    if job_type == "moderation_package":
        await _moderation_package(bot, api, settings, payload)
        return
    if job_type == "support_notify":
        await _support_notify(bot, settings, payload)
        return
    if job_type in {"broadcast_batch", "broadcast_send", "broadcast_test"}:
        await deliver_broadcast(bot, api, job_type, payload)
        return
    if job_type == "withdraw_listing":
        await _withdraw(bot, settings, payload)
        return
    raise JobFail(f"unsupported job {job_type}", retry=False)


async def _moderation_package(
    bot: Bot,
    api: ApiClient,
    settings: Settings,
    payload: dict[str, Any],
) -> None:
    from bot.services.moderation import send_moderation_package

    listing_id = str(payload.get("listingId") or "")
    if not listing_id:
        raise JobFail("listingId missing", retry=False)
    listing = await api.get_listing(listing_id)
    if str(listing.get("status") or "") != "PENDING_REVIEW":
        return
    user = None
    author_tg = listing.get("authorTelegramId")
    if author_tg:
        try:
            user = await api.get_user(int(author_tg))
        except Exception:
            user = None
    await send_moderation_package(bot, api, settings, listing, user=user)


async def _support_notify(bot: Bot, settings: Settings, payload: dict[str, Any]) -> None:
    """Forward support to admin group — user text as Telegram blockquote. No reply buttons."""
    name = html.escape(str(payload.get("name") or "—"))
    phone = html.escape(str(payload.get("phone") or "—"))
    reason = html.escape(str(payload.get("reason") or "support"))
    message = html.escape(str(payload.get("message") or "").strip())
    source = html.escape(str(payload.get("source") or "web"))
    tg = payload.get("telegramId")
    username = payload.get("telegramUsername")
    chat_id = payload.get("telegramChatId")
    meta: list[str] = [
        "<b>🆘 Support message</b>",
        f"Source: {source}",
        f"Reason: {reason}",
        f"Name: {name}",
        f"Phone: {phone}",
    ]
    if tg is not None:
        meta.append(f"Telegram ID: <code>{html.escape(str(tg))}</code>")
    if isinstance(username, str) and username.strip():
        handle = html.escape(username.lstrip("@"))
        meta.append(f"Username: @{handle}")
    if chat_id is not None:
        meta.append(f"Chat ID: <code>{html.escape(str(chat_id))}</code>")
    quote = f"<blockquote>{message}</blockquote>" if message else "<blockquote>—</blockquote>"
    text = "\n".join(meta) + "\n\n" + quote + "\n\n<i>Reply in Console → Support (no reply here).</i>"
    try:
        await bot.send_message(settings.admin_chat_id, text)
    except Exception as exc:
        raise JobFail(exc.__class__.__name__, retry=True) from exc


async def _publish(bot: Bot, api: ApiClient, settings: Settings, payload: dict[str, Any]) -> None:
    listing_id = str(payload.get("listingId") or "")
    if not listing_id:
        raise JobFail("listingId missing", retry=False)
    admin_name = _admin_name(payload.get("approvedBy"))
    admin_tg = settings.admin_telegram_ids[0] if settings.admin_telegram_ids else 1
    listing = await api.get_listing(listing_id)
    status = str(listing.get("status") or "")
    if status == "ACTIVE":
        await _edit_moderation(bot, listing_id, listing, f"Handled in console by {admin_name}")
        return
    if status == "PENDING_REVIEW":
        try:
            listing = await api.claim_publish(listing_id, admin_telegram_id=admin_tg)
            status = "PUBLISHING"
        except ApiError as exc:
            if exc.status != 409:
                raise
            listing = await api.get_listing(listing_id)
            status = str(listing.get("status") or "")
    if status == "ACTIVE":
        await _edit_moderation(bot, listing_id, listing, f"Handled in console by {admin_name}")
        return
    if status != "PUBLISHING":
        raise JobFail(f"listing status {status or 'unknown'}", retry=False)

    draft = listing_to_draft(listing)
    html_text = build_post_html(draft, lang="ru", code=None, include_id=False)
    try:
        published = await publish_listing(
            bot,
            settings.public_channel_id,
            draft,
            html_text,
            button_mode=settings.album_button_mode,
            with_channel_button=True,
            lang="ru",
        )
        if published.file_ids:
            try:
                await api.bind_photo_file_ids(listing_id, published.file_ids)
            except Exception:
                logger.exception("failed to bind channel photo file ids for %s", listing_id)
        await api.mark_published(
            listing_id,
            channel_message_ids=published.message_ids,
            admin_telegram_id=admin_tg,
        )
        # Website cards need R2 URLs; channel already used Telegram file_ids.
        schedule_mirror(bot, api, listing)
    except Exception as exc:
        logger.exception("console publish failed for %s", listing_id)
        try:
            await api.publish_failed(listing_id)
        except Exception:
            logger.exception("publish_failed call failed for %s", listing_id)
        raise JobFail(exc.__class__.__name__, retry=True) from exc

    await _edit_moderation(bot, listing_id, listing, f"Handled in console by {admin_name}")
    author_id = _positive_int(listing.get("authorTelegramId"))
    if author_id and published.message_ids:
        link = await _channel_link(bot, settings.public_channel_id, published.message_ids[0])
        await _tell_published(bot, api, author_id, link)


async def _reject(bot: Bot, api: ApiClient, payload: dict[str, Any]) -> None:
    listing_id = str(payload.get("listingId") or "")
    reason = _plain(payload.get("reason")) or "other"
    admin_name = _admin_name(payload.get("rejectedBy"))
    listing: dict[str, Any] = {}
    if listing_id:
        try:
            listing = await api.get_listing(listing_id)
        except ApiError as exc:
            if exc.status != 404:
                raise
    author_id = _positive_int(payload.get("authorTelegramId")) or _positive_int(
        listing.get("authorTelegramId")
    )
    if author_id is None:
        raise JobFail("authorTelegramId missing", retry=False)
    await _send_user(bot, api, author_id, _rejected_text(await _language(api, author_id), reason))
    if listing_id:
        await _edit_moderation(bot, listing_id, listing, f"Rejected in console by {admin_name}")


async def _notify(bot: Bot, api: ApiClient, payload: dict[str, Any]) -> None:
    telegram_id = _positive_int(payload.get("telegramId"))
    text = _plain(payload.get("message"))
    if telegram_id is None or not text:
        raise JobFail("notify payload is incomplete", retry=False)
    await _send_user(bot, api, telegram_id, html.escape(text))


async def _withdraw(bot: Bot, settings: Settings, payload: dict[str, Any]) -> None:
    raw = payload.get("channelMessageIds")
    ids: list[int] = []
    if isinstance(raw, str):
        for part in raw.split(","):
            value = _positive_int(part.strip())
            if value is not None:
                ids.append(value)
    elif isinstance(raw, (int, float)) and not isinstance(raw, bool):
        value = _positive_int(raw)
        if value is not None:
            ids.append(value)
    for message_id in ids:
        try:
            await bot.delete_message(settings.public_channel_id, message_id)
        except Exception as exc:
            if "message to delete not found" in str(exc).lower():
                continue
            raise JobFail(exc.__class__.__name__, retry=True) from exc


async def _send_user(bot: Bot, api: ApiClient, telegram_id: int, text: str) -> None:
    try:
        await bot.send_message(telegram_id, text)
    except Exception as exc:
        waited = retry_after_seconds(exc)
        if waited is not None:
            raise JobFail("telegram retry", retry=True) from exc
        if is_bot_blocked(exc):
            await api.mark_bot_blocked(telegram_id)
            return
        raise JobFail(exc.__class__.__name__, retry=True) from exc


async def _tell_published(bot: Bot, api: ApiClient, telegram_id: int, link: str | None) -> None:
    try:
        lang = await _language(api, telegram_id)
        markup = None
        if link:
            markup = InlineKeyboardMarkup(
                inline_keyboard=[
                    [InlineKeyboardButton(text=t(lang, "published.open_channel"), url=link)],
                ],
            )
        await bot.send_message(telegram_id, t(lang, "published.user"), reply_markup=markup)
    except Exception:
        logger.exception("published notice failed")


async def _edit_moderation(bot: Bot, listing_id: str, listing: dict[str, Any], text: str) -> None:
    ref = ref_from_listing(listing, listing_id)
    if ref is None:
        return
    chat_id, message_id = ref
    try:
        await bot.edit_message_text(
            html.escape(text),
            chat_id=chat_id,
            message_id=message_id,
            reply_markup=InlineKeyboardMarkup(inline_keyboard=[]),
        )
    except Exception:
        logger.warning("could not edit moderation message for %s", listing_id)


async def _language(api: ApiClient, telegram_id: int) -> str:
    try:
        user = await api.get_user(telegram_id)
    except ApiError:
        return "ru"
    language = user.get("language")
    return language if language in {"ru", "kk"} else "ru"


def _rejected_text(lang: str, reason: str) -> str:
    safe = html.escape(reason).replace("{", "{{").replace("}", "}}")
    return t(lang, "rejected.user", reason=safe)


async def _fail(api: ApiClient, job_id: str, error: str, *, retry: bool) -> None:
    try:
        await api.fail_job(job_id, WORKER_ID, error, retry=retry)
    except Exception:
        logger.exception("could not fail job %s", job_id)


async def _channel_link(bot: Bot, channel_id: int, message_id: int) -> str | None:
    try:
        chat = await bot.get_chat(channel_id)
        username = getattr(chat, "username", None)
        if username:
            return f"https://t.me/{username}/{message_id}"
    except Exception:
        return None
    return None


def _admin_name(value: object) -> str:
    return _plain(value, limit=80) or "console"


def _plain(value: object, *, limit: int = 500) -> str:
    text = re.sub(r"[\r\n\x00]", " ", str(value or "")).strip()
    return text[:limit]


def _positive_int(value: object) -> int | None:
    if isinstance(value, bool):
        return None
    if isinstance(value, int) and value > 0:
        return value
    if isinstance(value, float) and value.is_integer() and value > 0:
        return int(value)
    if isinstance(value, str) and value.isdigit() and int(value) > 0:
        return int(value)
    return None
