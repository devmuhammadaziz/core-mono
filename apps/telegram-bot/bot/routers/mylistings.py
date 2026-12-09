from __future__ import annotations

from typing import Any

from aiogram import F, Router
from aiogram.fsm.context import FSMContext
from aiogram.types import CallbackQuery, InlineKeyboardButton, InlineKeyboardMarkup, Message

from bot.api_client import ApiClient, ApiError
from bot.config import get_settings
from bot.flows.draft_codec import listing_to_draft
from bot.flows.engine import start_posting
from bot.flows.options import (
    CITY_LABELS,
    DEAL_TYPE_LABELS,
    DISTRICT_LABELS,
    LISTING_STATUS_LABELS,
    PROPERTY_TYPE_LABELS,
)
from bot.i18n import t
from bot.render.post import format_price

router = Router(name="mylistings")


async def show_my_listings(message: Message, api: ApiClient, api_user: dict[str, Any] | None) -> None:
    assert message.from_user
    lang = _lang(api_user)
    try:
        payload = await api.get_user_listings(message.from_user.id, limit=10)
    except ApiError:
        await message.answer(t(lang, "error.api.unavailable"))
        return

    items = payload.get("listings") or payload.get("data") or []
    if not isinstance(items, list):
        items = []

    if not items:
        await message.answer(t(lang, "mylistings.empty"))
        return

    await message.answer(t(lang, "mylistings.title"))
    for listing in items:
        await _send_listing_card(message, listing, lang)


async def _send_listing_card(message: Message, listing: dict[str, Any], lang: str) -> None:
    prop = listing.get("propertyType", "")
    city = listing.get("city", "astana")
    district = listing.get("district", "")
    price = listing.get("price", 0)
    status = listing.get("status", "")
    prop_label = t(lang, PROPERTY_TYPE_LABELS.get(prop, f"choice.property_type.{prop}"))
    city_label = t(lang, CITY_LABELS.get(city, f"choice.city.{city}"))
    dist_label = t(lang, DISTRICT_LABELS.get(district, f"choice.district.{district}"))
    status_label = t(lang, LISTING_STATUS_LABELS.get(status, f"choice.listing_status.{status}"))
    text = t(
        lang,
        "mylistings.card",
        type=prop_label,
        city=city_label,
        district=dist_label,
        price=format_price(int(price), with_currency=False),
        status=status_label,
    )
    buttons: list[list[InlineKeyboardButton]] = []
    channel_ids = listing.get("channelMessageIds") or []
    settings = get_settings()
    if status == "ACTIVE" and channel_ids:
        link = await _channel_link(message.bot, settings.public_channel_id, channel_ids[0])
        if link:
            buttons.append(
                [
                    InlineKeyboardButton(
                        text=t(lang, "mylistings.action.open_channel"),
                        url=link,
                    ),
                ],
            )
    if status in ("ACTIVE", "PENDING_REVIEW", "PUBLISHING"):
        buttons.append(
            [
                InlineKeyboardButton(
                    text=t(lang, "mylistings.action.withdraw"),
                    callback_data=f"ml:w:{listing['id']}",
                ),
            ],
        )
    buttons.append(
        [
            InlineKeyboardButton(
                text=t(lang, "mylistings.action.repost"),
                callback_data=f"ml:r:{listing['id']}",
            ),
        ],
    )
    await message.answer(text, reply_markup=InlineKeyboardMarkup(inline_keyboard=buttons))


@router.callback_query(F.data.startswith("ml:w:"))
async def withdraw_ask(callback: CallbackQuery) -> None:
    listing_id = (callback.data or "").split(":", 2)[-1]
    kb = InlineKeyboardMarkup(
        inline_keyboard=[
            [
                InlineKeyboardButton(text="✅", callback_data=f"ml:wy:{listing_id}"),
                InlineKeyboardButton(text="❌", callback_data=f"ml:wn:{listing_id}"),
            ],
        ],
    )
    await callback.answer()
    if callback.message:
        await callback.message.answer("Confirm withdraw?", reply_markup=kb)


@router.callback_query(F.data.startswith("ml:wy:"))
async def withdraw_confirm(
    callback: CallbackQuery,
    api: ApiClient,
    api_user: dict[str, Any] | None = None,
) -> None:
    if not callback.from_user:
        return
    listing_id = (callback.data or "").split(":", 2)[-1]
    lang = _lang(api_user)
    try:
        listing = await api.withdraw_listing(listing_id, telegram_id=callback.from_user.id)
    except ApiError:
        await callback.answer(t(lang, "error.api.unavailable"), show_alert=True)
        return

    settings = get_settings()
    for mid in listing.get("channelMessageIds") or []:
        try:
            await callback.bot.delete_message(settings.public_channel_id, mid)
        except Exception:
            pass

    await callback.answer()
    if callback.message:
        await callback.message.answer(
            t(lang, "mylistings.withdrawn"),
        )


@router.callback_query(F.data.startswith("ml:r:"))
async def repost_listing(
    callback: CallbackQuery,
    state: FSMContext,
    api: ApiClient,
    api_user: dict[str, Any] | None = None,
) -> None:
    if not callback.from_user:
        return
    listing_id = (callback.data or "").split(":", 2)[-1]
    lang = _lang(api_user)
    try:
        listing = await api.get_listing(listing_id)
    except ApiError:
        await callback.answer(t(lang, "error.api.unavailable"), show_alert=True)
        return

    if listing.get("authorTelegramId") != callback.from_user.id:
        await callback.answer("Forbidden", show_alert=True)
        return

    draft = listing_to_draft(listing)
    await callback.answer()
    if callback.message:
        await start_posting(
            callback,
            state,
            lang,
            api_user,
            bot=callback.bot,
            initial_draft=draft,
        )


def _lang(api_user: dict[str, Any] | None) -> str:
    if isinstance(api_user, dict) and api_user.get("language") in ("ru", "kk"):
        return str(api_user["language"])
    return "ru"


async def _channel_link(bot: Any, channel_id: int, message_id: int) -> str | None:
    try:
        chat = await bot.get_chat(channel_id)
        if chat.username:
            return f"https://t.me/{chat.username}/{message_id}"
    except Exception:
        return None
    return None