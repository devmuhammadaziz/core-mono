from __future__ import annotations

import logging
from datetime import datetime, timezone
from typing import Any

from aiogram import F, Router
from aiogram.types import CallbackQuery, InlineKeyboardButton, InlineKeyboardMarkup

from bot.api_client import ApiClient, ApiError
from bot.config import Settings, get_settings
from bot.flows.draft_codec import listing_to_draft
from bot.i18n import t
from bot.render.post import build_post_html
from bot.render.publish import publish_listing
from bot.services.photos import schedule_mirror

logger = logging.getLogger(__name__)

router = Router(name="moderation")

_REJECT_LABELS = {
    "wrong_info": "Wrong info",
    "bad_photos": "Bad photos",
    "spam_duplicate": "Spam/duplicate",
    "other": "Other",
}


def _admin_allowed(callback: CallbackQuery, settings: Settings) -> bool:
    if not callback.from_user or not callback.message:
        return False
    if callback.message.chat.id != settings.admin_chat_id:
        return False
    return callback.from_user.id in settings.admin_telegram_ids


@router.callback_query(F.data.startswith("mod:ok:"))
async def mod_confirm(callback: CallbackQuery, api: ApiClient) -> None:
    settings = get_settings()
    if not _admin_allowed(callback, settings):
        await callback.answer("Not allowed", show_alert=True)
        return
    listing_id = (callback.data or "").split(":", 2)[-1]
    assert callback.from_user

    try:
        listing = await api.claim_publish(listing_id, admin_telegram_id=callback.from_user.id)
    except ApiError as exc:
        await callback.answer(
            "Already processed" if exc.status == 409 else "Failed",
            show_alert=True,
        )
        return

    draft = listing_to_draft(listing)
    html_text = build_post_html(draft, lang="ru", code=None, include_id=False)

    try:
        published = await publish_listing(
            callback.bot,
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
            admin_telegram_id=callback.from_user.id,
        )
        # Website cards need R2 URLs; channel already used Telegram file_ids.
        schedule_mirror(callback.bot, api, listing)
    except Exception:
        logger.exception("Channel publish failed for %s", listing_id)
        await api.publish_failed(listing_id)
        await callback.answer("Publish failed — try again", show_alert=True)
        return

    admin_uname = callback.from_user.username or str(callback.from_user.id)
    now = datetime.now(timezone.utc).strftime("%H:%M")
    channel_link = await _channel_post_link(
        callback.bot,
        settings.public_channel_id,
        published.message_ids[0],
    )
    summary = f"✅ Published by @{admin_uname} · {now}"
    if channel_link:
        summary += f"\n{channel_link}"

    await callback.answer("Published")
    if callback.message:
        await callback.message.edit_text(summary, reply_markup=None)

    author_id = listing.get("authorTelegramId")
    if author_id:
        await _notify_user_published(callback.bot, api, int(author_id), listing, channel_link)


@router.callback_query(F.data.startswith("mod:no:"))
async def mod_cancel_start(callback: CallbackQuery) -> None:
    settings = get_settings()
    if not _admin_allowed(callback, settings):
        await callback.answer("Not allowed", show_alert=True)
        return
    listing_id = (callback.data or "").split(":", 2)[-1]
    kb = InlineKeyboardMarkup(
        inline_keyboard=[
            [
                InlineKeyboardButton(text="Wrong info", callback_data=f"mod:rej:wrong_info:{listing_id}"),
                InlineKeyboardButton(text="Bad photos", callback_data=f"mod:rej:bad_photos:{listing_id}"),
            ],
            [
                InlineKeyboardButton(text="Spam/duplicate", callback_data=f"mod:rej:spam_duplicate:{listing_id}"),
                InlineKeyboardButton(text="Other", callback_data=f"mod:rej:other:{listing_id}"),
            ],
            [
                InlineKeyboardButton(text="⬅️ Back", callback_data=f"mod:back:{listing_id}"),
            ],
        ],
    )
    await callback.answer()
    if callback.message:
        await callback.message.edit_reply_markup(reply_markup=kb)


@router.callback_query(F.data.startswith("mod:back:"))
async def mod_cancel_back(callback: CallbackQuery) -> None:
    settings = get_settings()
    if not _admin_allowed(callback, settings):
        await callback.answer("Not allowed", show_alert=True)
        return
    listing_id = (callback.data or "").split(":", 2)[-1]
    kb = InlineKeyboardMarkup(
        inline_keyboard=[
            [
                InlineKeyboardButton(text="✅ Confirm", callback_data=f"mod:ok:{listing_id}"),
                InlineKeyboardButton(text="❌ Cancel", callback_data=f"mod:no:{listing_id}"),
            ],
        ],
    )
    await callback.answer()
    if callback.message:
        await callback.message.edit_reply_markup(reply_markup=kb)


@router.callback_query(F.data.startswith("mod:rej:"))
async def mod_reject(callback: CallbackQuery, api: ApiClient) -> None:
    settings = get_settings()
    if not _admin_allowed(callback, settings):
        await callback.answer("Not allowed", show_alert=True)
        return
    parts = (callback.data or "").split(":")
    if len(parts) != 4:
        return
    reason_key = parts[2]
    listing_id = parts[3]
    assert callback.from_user

    reason_label = _REJECT_LABELS.get(reason_key, reason_key)
    try:
        listing = await api.reject_listing(
            listing_id,
            reason=reason_label,
            admin_telegram_id=callback.from_user.id,
        )
    except ApiError:
        await callback.answer("Already processed", show_alert=True)
        return

    admin_uname = callback.from_user.username or str(callback.from_user.id)
    await callback.answer("Rejected")
    if callback.message:
        await callback.message.edit_text(
            f"❌ Rejected: {reason_label} by @{admin_uname}",
            reply_markup=None,
        )

    author_id = listing.get("authorTelegramId")
    if author_id:
        await _notify_user_rejected(callback.bot, api, int(author_id), listing, reason_key)


async def _channel_post_link(bot: Any, channel_id: int, message_id: int) -> str | None:
    try:
        chat = await bot.get_chat(channel_id)
        if chat.username:
            return f"https://t.me/{chat.username}/{message_id}"
    except Exception:
        return None
    return None


async def _notify_user_published(
    bot: Any,
    api: ApiClient,
    telegram_id: int,
    listing: dict[str, Any],
    link: str | None,
) -> None:
    try:
        user = await api.get_user(telegram_id)
    except ApiError:
        user = {"language": "ru"}
    lang = user.get("language", "ru")
    kb = None
    if link:
        kb = InlineKeyboardMarkup(
            inline_keyboard=[
                [InlineKeyboardButton(text=t(lang, "published.open_channel"), url=link)],
            ],
        )
    await bot.send_message(telegram_id, t(lang, "published.user"), reply_markup=kb)


async def _notify_user_rejected(
    bot: Any,
    api: ApiClient,
    telegram_id: int,
    listing: dict[str, Any],
    reason_key: str,
) -> None:
    try:
        user = await api.get_user(telegram_id)
    except ApiError:
        user = {"language": "ru"}
    lang = user.get("language", "ru")
    reason = t(lang, f"reject_reason.{reason_key}")
    await bot.send_message(telegram_id, t(lang, "rejected.user", reason=reason))