from __future__ import annotations

import logging
from typing import Any

from aiogram import Bot
from aiogram.types import InlineKeyboardButton, InlineKeyboardMarkup

from bot.api_client import ApiClient
from bot.config import Settings
from bot.flows.draft_codec import listing_to_draft
from bot.render.post import build_post_html
from bot.render.publish import preview_listing
from bot.services.moderation_ref import remember

logger = logging.getLogger(__name__)


async def send_moderation_package(
    bot: Bot,
    api: ApiClient,
    settings: Settings,
    listing: dict[str, Any],
    *,
    user: dict[str, Any] | None,
) -> None:
    draft = listing_to_draft(listing)
    post_lang = settings.channel_post_lang
    html_text = build_post_html(draft, lang=post_lang, code=None, include_id=False)

    preview = await preview_listing(
        bot,
        settings.admin_chat_id,
        draft,
        html_text,
    )
    listing_id = str(listing.get("id") or "")
    if preview.file_ids and listing_id:
        try:
            await api.bind_photo_file_ids(listing_id, preview.file_ids)
        except Exception:
            logger.exception("failed to bind preview photo file ids for %s", listing_id)
    anchor_id = preview.message_ids[0] if preview.message_ids else None

    summary = _format_admin_summary(listing, user=user)
    kb = InlineKeyboardMarkup(
        inline_keyboard=[
            [
                InlineKeyboardButton(text="✅ Confirm", callback_data=f"mod:ok:{listing['id']}"),
                InlineKeyboardButton(text="❌ Cancel", callback_data=f"mod:no:{listing['id']}"),
            ],
        ],
    )
    sent = await bot.send_message(
        settings.admin_chat_id,
        summary,
        reply_markup=kb,
        reply_to_message_id=anchor_id,
    )
    if listing_id:
        remember(listing_id, sent.chat.id, sent.message_id)
        await api.set_moderation_message(
            listing_id,
            chat_id=sent.chat.id,
            message_id=sent.message_id,
        )


def _format_admin_summary(listing: dict[str, Any], *, user: dict[str, Any] | None) -> str:
    deal = listing.get("dealType", "")
    prop = listing.get("propertyType", "")
    city = listing.get("city", "astana")
    district = listing.get("district", "")
    price = listing.get("price", 0)

    name = "Unknown"
    username = ""
    phone = listing.get("contactPhone", "")
    tg_id = listing.get("authorTelegramId", "")

    if user:
        parts = [user.get("firstName"), user.get("lastName")]
        name = " ".join(p for p in parts if p) or name
        if user.get("username"):
            username = f"@{user['username']}"

    lines = [
        "🆕 New listing",
        f"{deal.title()} · {prop.title()} · {str(city).title()} · {str(district).title()}",
        f"Price: {price:,} ₸".replace(",", " "),
        f"From: {name} ({username}) · {phone} · tg id {tg_id}",
    ]
    return "\n".join(lines)