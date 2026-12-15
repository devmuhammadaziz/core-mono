from __future__ import annotations

from typing import Any

from aiogram import F, Router
from aiogram.filters import Command
from aiogram.fsm.context import FSMContext
from aiogram.types import CallbackQuery, InlineKeyboardButton, InlineKeyboardMarkup, Message

from bot.api_client import ApiClient, ApiError
from bot.filters import LocalizedText
from bot.flows.draft_codec import draft_to_api
from bot.flows.engine import (
    PostingFSM,
    choice_callback_filter,
    extra_callback_filter,
    handle_cancel_confirm,
    handle_choice_callback,
    handle_extra_callback,
    handle_multi_done,
    handle_multi_toggle,
    handle_nav_back,
    handle_nav_callback,
    handle_nav_cancel,
    handle_nav_skip,
    handle_photos_done,
    handle_photos_message,
    handle_photos_reset,
    handle_price_warn_callback,
    handle_text_input,
    multi_callback_filter,
    nav_callback_filter,
    price_warn_callback_filter,
    show_current_step,
    start_posting,
)
from bot.flows.steps import STEPS, get_step, get_draft_value, format_step_value
from bot.i18n import t
from bot.keyboards import main_menu_keyboard
from bot.services.events import emit
from bot.services.moderation import send_moderation_package
from bot.services.runtime import current_runtime

router = Router(name="posting")


def _lang(api_user: dict[str, Any] | None, data: dict[str, Any]) -> str:
    if data.get("lang") in ("ru", "kk"):
        return str(data["lang"])
    if isinstance(api_user, dict) and api_user.get("language") in ("ru", "kk"):
        return str(api_user["language"])
    return "ru"


@router.callback_query(F.func(lambda c: choice_callback_filter(c.data or "")))
async def cb_choice(cb: CallbackQuery, state: FSMContext, api_user: dict[str, Any] | None = None) -> None:
    data = await state.get_data()
    await handle_choice_callback(cb, state, _lang(api_user, data))


@router.callback_query(F.func(lambda c: multi_callback_filter(c.data or "")))
async def cb_multi(cb: CallbackQuery, state: FSMContext, api_user: dict[str, Any] | None = None) -> None:
    data = await state.get_data()
    lang = _lang(api_user, data)
    if cb.data and cb.data.endswith(":done"):
        await handle_multi_done(cb, state, lang)
    else:
        await handle_multi_toggle(cb, state, lang)


@router.callback_query(F.func(lambda c: extra_callback_filter(c.data or "")))
async def cb_extra(cb: CallbackQuery, state: FSMContext, api_user: dict[str, Any] | None = None) -> None:
    data = await state.get_data()
    await handle_extra_callback(cb, state, _lang(api_user, data))


@router.callback_query(F.func(lambda c: price_warn_callback_filter(c.data or "")))
async def cb_price_warn(cb: CallbackQuery, state: FSMContext, api_user: dict[str, Any] | None = None) -> None:
    data = await state.get_data()
    await handle_price_warn_callback(cb, state, _lang(api_user, data))


@router.callback_query(F.func(lambda c: nav_callback_filter(c.data or "")))
async def cb_nav(cb: CallbackQuery, state: FSMContext, api_user: dict[str, Any] | None = None) -> None:
    data = await state.get_data()
    await handle_nav_callback(cb, state, _lang(api_user, data))


@router.message(PostingFSM.step, F.text)
async def on_text(message: Message, state: FSMContext, api_user: dict[str, Any] | None = None) -> None:
    data = await state.get_data()
    lang = _lang(api_user, data)
    text = message.text or ""
    if text == t(lang, "nav.back") or text == t("kk" if lang == "ru" else "ru", "nav.back"):
        await handle_nav_back(message, state, lang)
        return
    if text == t(lang, "nav.skip") or text == t("kk" if lang == "ru" else "ru", "nav.skip"):
        await handle_nav_skip(message, state, lang)
        return
    if text in (t(lang, "nav.cancel"), t("kk" if lang == "ru" else "ru", "nav.cancel")):
        await handle_nav_cancel(message, state, lang)
        return
    await handle_text_input(message, state, lang)


@router.message(PostingFSM.photos, LocalizedText("nav.done"))
async def photos_done(message: Message, state: FSMContext, api_user: dict[str, Any] | None = None) -> None:
    data = await state.get_data()
    await handle_photos_done(message, state, _lang(api_user, data))


@router.message(PostingFSM.photos, LocalizedText("nav.reset_photos"))
async def photos_reset(message: Message, state: FSMContext, api_user: dict[str, Any] | None = None) -> None:
    data = await state.get_data()
    await handle_photos_reset(message, state, _lang(api_user, data))


@router.message(PostingFSM.photos)
async def photos_incoming(
    message: Message,
    state: FSMContext,
    album_messages: list[Message] | None = None,
    api_user: dict[str, Any] | None = None,
) -> None:
    data = await state.get_data()
    lang = _lang(api_user, data)
    if message.text:
        if message.text in (t(lang, "nav.back"), t("kk" if lang == "ru" else "ru", "nav.back")):
            await handle_nav_back(message, state, lang)
            return
        if message.text in (t(lang, "nav.cancel"), t("kk" if lang == "ru" else "ru", "nav.cancel")):
            await handle_nav_cancel(message, state, lang)
            return
    await handle_photos_message(message, state, lang, album_messages=album_messages)


@router.message(PostingFSM.cancel_confirm, LocalizedText("nav.yes"))
async def cancel_yes(message: Message, state: FSMContext, api_user: dict[str, Any] | None = None) -> None:
    data = await state.get_data()
    await handle_cancel_confirm(message, state, _lang(api_user, data), confirmed=True)


@router.message(PostingFSM.cancel_confirm, LocalizedText("nav.no"))
async def cancel_no(message: Message, state: FSMContext, api_user: dict[str, Any] | None = None) -> None:
    data = await state.get_data()
    await handle_cancel_confirm(message, state, _lang(api_user, data), confirmed=False)


@router.message(Command("cancel"))
async def cmd_cancel(message: Message, state: FSMContext, api_user: dict[str, Any] | None = None) -> None:
    current = await state.get_state()
    if not current:
        return
    data = await state.get_data()
    await handle_nav_cancel(message, state, _lang(api_user, data))


@router.message(PostingFSM.preview, LocalizedText("nav.cancel"))
async def preview_cancel(message: Message, state: FSMContext, api_user: dict[str, Any] | None = None) -> None:
    data = await state.get_data()
    await handle_nav_cancel(message, state, _lang(api_user, data))


@router.message(PostingFSM.preview, LocalizedText("preview.submit"))
async def preview_submit(
    message: Message,
    state: FSMContext,
    api: ApiClient,
    api_user: dict[str, Any] | None = None,
) -> None:
    assert message.from_user
    data = await state.get_data()
    lang = _lang(api_user, data)
    runtime = await current_runtime()
    if not runtime.posting_enabled:
        await message.answer(t(lang, "posting.paused"), reply_markup=main_menu_keyboard(lang))
        return
    draft = data.get("draft") or {}
    username = message.from_user.username or (api_user or {}).get("username")
    payload = draft_to_api(draft, telegram_username=username)

    try:
        result = await api.create_listing(telegram_id=message.from_user.id, draft=payload)
    except ApiError as exc:
        if exc.code == "DAILY_LIMIT":
            await message.answer(t(lang, "error.api.daily_limit", limit=runtime.daily_post_limit))
        elif exc.code == "TOO_MANY_PENDING":
            await message.answer(
                t(lang, "error.api.too_many_pending", limit=runtime.max_pending_per_user),
            )
        elif exc.code == "DUPLICATE":
            await message.answer(t(lang, "error.api.duplicate"))
        elif exc.status == 422:
            await message.answer(t(lang, "error.api.validation"))
        else:
            await message.answer(t(lang, "error.api.unavailable"))
        return

    await message.answer(t(lang, "submit.success"), reply_markup=main_menu_keyboard(lang))
    emit("post_submitted", message.from_user.id)
    # Do not upload to R2 here — channel uses Telegram file_ids.
    # Mirror to R2 only after approve/publish (website needs public URLs).
    await state.clear()

    from bot.config import get_settings

    await send_moderation_package(
        message.bot,
        api,
        get_settings(),
        result,
        user=api_user,
    )


@router.message(PostingFSM.preview, LocalizedText("preview.edit"))
async def preview_edit(message: Message, state: FSMContext, api_user: dict[str, Any] | None = None) -> None:
    data = await state.get_data()
    lang = _lang(api_user, data)
    draft = data.get("draft") or {}
    rows: list[list[InlineKeyboardButton]] = []
    row: list[InlineKeyboardButton] = []
    for step in STEPS:
        if step.key in ("deal_type", "property_type"):
            continue
        if not step.applies_to(draft):
            continue
        label = t(lang, step.edit_label_key)
        value = get_draft_value(draft, step.store_path)
        if value is not None and value != [] and value != "":
            try:
                display = format_step_value(lang, step, value)
                label = f"{label}: {display}"
            except Exception:
                pass
        row.append(InlineKeyboardButton(text=label[:60], callback_data=f"ed:{step.key}"))
        if len(row) >= 1:
            rows.append(row)
            row = []
    if row:
        rows.append(row)
    await state.set_state(PostingFSM.edit_pick)
    await message.answer(t(lang, "edit_fields.title"), reply_markup=InlineKeyboardMarkup(inline_keyboard=rows))


@router.callback_query(PostingFSM.edit_pick, F.data.startswith("ed:"))
async def edit_field_picked(cb: CallbackQuery, state: FSMContext, api_user: dict[str, Any] | None = None) -> None:
    if not cb.data or not cb.message:
        return
    step_key = cb.data.split(":", 1)[1]
    data = await state.get_data()
    lang = _lang(api_user, data)
    await state.update_data(editing_from_preview=True)
    await cb.answer()
    await show_current_step(cb.bot, cb.message.chat.id, state, lang, step_key, user=api_user)