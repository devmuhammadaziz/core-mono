from __future__ import annotations

import logging
from typing import Any

from aiogram import Bot
from aiogram.fsm.context import FSMContext
from aiogram.fsm.state import State, StatesGroup
from aiogram.types import (
    CallbackQuery,
    InlineKeyboardButton,
    InlineKeyboardMarkup,
    Message,
)

from bot.services.events import emit
from bot.services.runtime import current_runtime
from bot.flows.steps import (
    Step,
    format_step_value,
    get_step,
    next_step,
    price_warning_key,
    resolve_choices,
    resolve_extra_buttons,
    resolve_prompt_key,
    set_draft_value,
    step_progress,
)
from bot.i18n import t
from bot.keyboards import (
    cancel_confirm_keyboard,
    choice_keyboard,
    main_menu_keyboard,
    multi_keyboard,
    nav_keyboard,
    photos_keyboard,
    preview_keyboard,
    remove_keyboard,
)
from bot.render.post import build_post_html

logger = logging.getLogger(__name__)

PREFIX_CHOICE = "ch"
PREFIX_MULTI = "mu"
PREFIX_EXTRA = "ex"
PREFIX_PRICE_WARN = "pw"
PREFIX_NAV = "nv"

MAX_PHOTOS = 10
_VALID_PHOTO_MIME = frozenset({"image/jpeg", "image/png", "image/webp"})


class PostingFSM(StatesGroup):
    step = State()
    photos = State()
    preview = State()
    edit_pick = State()
    cancel_confirm = State()
    price_warn = State()


async def start_posting(
    target: Message | CallbackQuery,
    state: FSMContext,
    lang: str,
    user: dict[str, Any] | None,
    *,
    bot: Bot,
    initial_draft: dict[str, Any] | None = None,
) -> None:
    actor_id = int(target.from_user.id) if target.from_user else None
    runtime = await current_runtime()
    if not runtime.posting_enabled:
        if isinstance(target, CallbackQuery):
            try:
                await target.answer()
            except Exception:
                logger.debug("posting paused callback already answered")
            chat_id = target.message.chat.id if target.message else actor_id
        else:
            chat_id = target.chat.id
        if chat_id is not None:
            await bot.send_message(chat_id, t(lang, "posting.paused"))
        return

    preserved = initial_draft
    await state.clear()
    draft: dict[str, Any] = preserved if preserved else {
        "photos": [],
        "details": {},
    }
    if "details" not in draft:
        draft["details"] = {}
    if "photos" not in draft:
        draft["photos"] = []
    if user:
        if user.get("phone"):
            draft["_user_phone"] = user["phone"]
        if user.get("username"):
            draft["telegram_username"] = user["username"]
            draft["_telegram_username"] = user["username"]

    await state.update_data(
        draft=draft,
        step_history=[],
        current_step_key=None,
        prompt_message_id=None,
        lang=lang,
        multi_pick={},
    )
    await state.set_state(PostingFSM.step)
    if actor_id:
        emit("post_started", actor_id)

    if isinstance(target, CallbackQuery):
        if target.message:
            await target.answer()
        chat_id = target.message.chat.id if target.message else actor_id
    else:
        chat_id = target.chat.id
    if chat_id is None:
        return

    if initial_draft and draft.get("price") and draft.get("photos"):
        await state.update_data(draft=draft, step_history=[], lang=lang)
        await state.set_state(PostingFSM.preview)
        await show_preview(bot, chat_id, draft, lang)
        return

    first = next_step(draft)
    if first is None:
        await bot.send_message(chat_id, t(lang, "error.generic"))
        return
    await show_current_step(bot, chat_id, state, lang, first.key, user=user)


async def show_current_step(
    bot: Bot,
    chat_id: int,
    state: FSMContext,
    lang: str,
    step_key: str,
    *,
    user: dict[str, Any] | None = None,
    edit: bool = False,
    message_id: int | None = None,
) -> None:
    step = get_step(step_key)
    data = await state.get_data()
    draft: dict[str, Any] = data.get("draft") or {"photos": [], "details": {}}
    if user and user.get("phone"):
        draft["_user_phone"] = user["phone"]
    if user and user.get("username"):
        draft["telegram_username"] = user.get("username")
        draft["_telegram_username"] = user.get("username")

    current_n, total = step_progress(draft, step_key)
    prompt = resolve_prompt_key(step, draft)
    body = f"{t(lang, 'step_progress', current=current_n, total=total)}\n\n{t(lang, prompt)}"

    await state.update_data(current_step_key=step_key, draft=draft)
    if chat_id > 0:
        emit("post_step", chat_id, step=step_key)

    if step.input_type == "photos":
        await state.set_state(PostingFSM.photos)
        msg = await bot.send_message(
            chat_id,
            body,
            reply_markup=photos_keyboard(lang),
        )
        await state.update_data(prompt_message_id=msg.message_id)
        return

    await state.set_state(PostingFSM.step)

    if step.input_type == "choice":
        kb = _with_inline_nav(_choice_markup(lang, step, draft), lang, skip=step.skippable)
        if edit and message_id:
            await bot.edit_message_text(
                body,
                chat_id=chat_id,
                message_id=message_id,
                reply_markup=kb,
            )
            await state.update_data(prompt_message_id=message_id)
        else:
            msg = await bot.send_message(
                chat_id,
                body,
                reply_markup=kb,
            )
            await state.update_data(prompt_message_id=msg.message_id)
        return

    if step.input_type == "multi":
        selected = set(data.get("multi_pick", {}).get(step_key, []))
        kb = _with_inline_nav(
            multi_keyboard(
                lang,
                prefix=f"{PREFIX_MULTI}:{step_key}",
                options=resolve_choices(step, draft),
                selected=selected,
                columns=step.choice_columns,
            ),
            lang,
            skip=step.skippable,
        )
        msg = await bot.send_message(chat_id, body, reply_markup=kb)
        await state.update_data(prompt_message_id=msg.message_id)
        return

    inline_extras = _extra_inline_markup(lang, step, draft, step_key)
    reply = nav_keyboard(lang, skip=step.skippable)
    if inline_extras:
        kb = _with_inline_nav(inline_extras, lang, skip=False)
        msg = await bot.send_message(chat_id, body, reply_markup=kb)
        await _send_reply_nav(bot, chat_id, lang, reply)
    else:
        msg = await bot.send_message(chat_id, body, reply_markup=reply)
    await state.update_data(prompt_message_id=msg.message_id)


async def _send_reply_nav(
    bot: Bot,
    chat_id: int,
    lang: str,
    reply: Any,
) -> None:
    hint = (t(lang, "nav.keyboard_hint") or "").strip() or f"{t(lang, 'nav.back')} · {t(lang, 'nav.cancel')}"
    await bot.send_message(chat_id, hint, reply_markup=reply, parse_mode=None)


def _with_inline_nav(
    markup: InlineKeyboardMarkup,
    lang: str,
    *,
    skip: bool,
) -> InlineKeyboardMarkup:
    rows = [list(row) for row in markup.inline_keyboard]
    nav_row: list[InlineKeyboardButton] = [
        InlineKeyboardButton(text=t(lang, "nav.back"), callback_data=f"{PREFIX_NAV}:back"),
        InlineKeyboardButton(text=t(lang, "nav.cancel"), callback_data=f"{PREFIX_NAV}:cancel"),
    ]
    rows.append(nav_row)
    if skip:
        rows.append(
            [InlineKeyboardButton(text=t(lang, "nav.skip"), callback_data=f"{PREFIX_NAV}:skip")],
        )
    return InlineKeyboardMarkup(inline_keyboard=rows)


def _choice_markup(lang: str, step: Step, draft: dict[str, Any]) -> InlineKeyboardMarkup:
    options = resolve_choices(step, draft)
    buttons: list[list[InlineKeyboardButton]] = []
    row: list[InlineKeyboardButton] = []
    phone = draft.get("_user_phone", "")
    for value, label_key in options:
        label = t(lang, label_key, phone=_format_phone_display(phone)) if (
            step.key == "contact_phone" and value == "my_phone"
        ) else t(lang, label_key)
        row.append(
            InlineKeyboardButton(
                text=label,
                callback_data=f"{PREFIX_CHOICE}:{step.key}:{value}",
            ),
        )
        if len(row) >= step.choice_columns:
            buttons.append(row)
            row = []
    if row:
        buttons.append(row)
    return InlineKeyboardMarkup(inline_keyboard=buttons)


def _extra_inline_markup(
    lang: str,
    step: Step,
    draft: dict[str, Any],
    step_key: str,
) -> InlineKeyboardMarkup | None:
    extras = resolve_extra_buttons(step, draft)
    if not extras:
        return None
    rows: list[list[InlineKeyboardButton]] = []
    row: list[InlineKeyboardButton] = []
    for slug, label_key, _stored in extras:
        row.append(
            InlineKeyboardButton(
                text=t(lang, label_key),
                callback_data=f"{PREFIX_EXTRA}:{step_key}:{slug}",
            ),
        )
        if len(row) >= 2:
            rows.append(row)
            row = []
    if row:
        rows.append(row)
    return InlineKeyboardMarkup(inline_keyboard=rows)


def _format_phone_display(phone: str) -> str:
    if not phone:
        return phone
    digits = phone.lstrip("+")
    if len(digits) != 11:
        return phone
    return f"+{digits[0]} {digits[1:4]} {digits[4:7]} {digits[7:9]} {digits[9:11]}"


async def handle_choice_callback(cb: CallbackQuery, state: FSMContext, lang: str) -> None:
    if not cb.data or not cb.message:
        await cb.answer()
        return
    parts = cb.data.split(":", 2)
    if len(parts) != 3 or parts[0] != PREFIX_CHOICE:
        return
    _, step_key, raw_value = parts
    step = get_step(step_key)
    if step.input_type != "choice":
        await cb.answer(t(lang, "wrong_input.choice"), show_alert=True)
        return

    data = await state.get_data()
    draft = data.get("draft") or {}
    value: Any = raw_value
    if step.normalize_choice:
        value = step.normalize_choice(raw_value)
    set_draft_value(draft, step.store_path, value)

    if step.key == "city":
        # Districts are city-scoped — force re-pick after city change.
        draft.pop("district", None)

    if step.key == "contact_phone":
        if raw_value == "my_phone":
            phone = draft.get("_user_phone")
            if not phone:
                await cb.answer(t(lang, "error.phone.invalid"), show_alert=True)
                return
            draft["contact_phone"] = phone
            draft.pop("_contact_phone_mode", None)
        else:
            draft["_contact_phone_mode"] = "other_phone"

    await _append_history(state, step_key)
    label = t(lang, step.edit_label_key)
    display = format_step_value(lang, step, value if step.key != "contact_phone" else raw_value)
    confirm_text = f"{label}: {display} ✓"
    await cb.message.edit_text(confirm_text, reply_markup=None)
    await cb.answer()

    await state.update_data(draft=draft, current_step_key=step_key)
    await _advance_after_step(cb.bot, cb.message.chat.id, state, lang, step_key, draft)


async def handle_multi_toggle(cb: CallbackQuery, state: FSMContext, lang: str) -> None:
    if not cb.data or not cb.message:
        await cb.answer()
        return
    parts = cb.data.split(":")
    if len(parts) != 4 or parts[0] != PREFIX_MULTI or parts[2] != "toggle":
        return
    step_key = parts[1]
    value = parts[3]
    step = get_step(step_key)
    data = await state.get_data()
    draft = data.get("draft") or {}
    multi_pick: dict[str, list[str]] = dict(data.get("multi_pick") or {})
    current = set(multi_pick.get(step_key, []))
    if value in current:
        current.remove(value)
    else:
        current.add(value)
    multi_pick[step_key] = sorted(current)
    kb = multi_keyboard(
        lang,
        prefix=f"{PREFIX_MULTI}:{step_key}",
        options=resolve_choices(step, draft),
        selected=current,
        columns=step.choice_columns,
    )
    await cb.message.edit_reply_markup(reply_markup=kb)
    await state.update_data(multi_pick=multi_pick)
    await cb.answer()


async def handle_multi_done(cb: CallbackQuery, state: FSMContext, lang: str) -> None:
    if not cb.data or not cb.message:
        await cb.answer()
        return
    parts = cb.data.split(":")
    if len(parts) != 3 or parts[0] != PREFIX_MULTI or parts[2] != "done":
        return
    step_key = parts[1]
    step = get_step(step_key)
    data = await state.get_data()
    draft = data.get("draft") or {}
    multi_pick: dict[str, list[str]] = dict(data.get("multi_pick") or {})
    selected = multi_pick.get(step_key, [])
    set_draft_value(draft, step.store_path, list(selected))
    multi_pick.pop(step_key, None)

    label = t(lang, step.edit_label_key)
    display = format_step_value(lang, step, selected)
    await cb.message.edit_text(f"{label}: {display} ✓", reply_markup=None)
    await cb.answer()
    await _append_history(state, step_key)
    await state.update_data(draft=draft, multi_pick=multi_pick, current_step_key=step_key)
    await _advance_after_step(cb.bot, cb.message.chat.id, state, lang, step_key, draft)


async def handle_extra_callback(cb: CallbackQuery, state: FSMContext, lang: str) -> None:
    if not cb.data or not cb.message:
        await cb.answer()
        return
    parts = cb.data.split(":", 2)
    if len(parts) != 3 or parts[0] != PREFIX_EXTRA:
        return
    _, step_key, slug = parts
    step = get_step(step_key)
    data = await state.get_data()
    draft = data.get("draft") or {}
    stored: Any | None = None
    for extra_slug, _label, value in resolve_extra_buttons(step, draft):
        if extra_slug == slug:
            stored = value
            break
    if stored is None:
        await cb.answer()
        return

    if step.key == "deposit" and slug == "none":
        set_draft_value(draft, step.store_path, 0)
    elif step.key == "available_from" and slug == "immediate":
        set_draft_value(draft, step.store_path, "immediate")
    elif step.key == "floor" and slug == "basement":
        set_draft_value(draft, step.store_path, 0)
    else:
        set_draft_value(draft, step.store_path, stored)

    await _append_history(state, step_key)
    label = t(lang, step.edit_label_key)
    val = get_stored_for_step(draft, step)
    display = format_step_value(lang, step, val)
    await cb.answer()
    await cb.message.edit_text(f"{label}: {display} ✓")
    await state.update_data(draft=draft, current_step_key=step_key)
    await _advance_after_step(cb.bot, cb.message.chat.id, state, lang, step_key, draft)


async def handle_text_input(message: Message, state: FSMContext, lang: str) -> None:
    if not message.text:
        return
    data = await state.get_data()
    step_key = data.get("current_step_key")
    if not step_key:
        return
    step = get_step(step_key)
    if step.input_type not in {"text", "number", "integer", "phone", "date"}:
        await message.answer(t(lang, _wrong_key_for_step(step)))
        return
    draft = data.get("draft") or {}
    if step.validator is None:
        return
    ok, value, err_key = step.validator(message.text, draft)
    if not ok:
        await message.answer(t(lang, err_key or "error.generic"))
        await _reask_step(message, state, lang, step_key)
        return

    if step.key == "price":
        assert isinstance(value, int)
        warn = price_warning_key(draft, value)
        if warn:
            await state.update_data(_pending_price=value, _price_warn_key=warn)
            await state.set_state(PostingFSM.price_warn)
            kb = InlineKeyboardMarkup(
                inline_keyboard=[
                    [
                        InlineKeyboardButton(
                            text=t(lang, "price_warning.confirm"),
                            callback_data=f"{PREFIX_PRICE_WARN}:ok",
                        ),
                        InlineKeyboardButton(
                            text=t(lang, "price_warning.change"),
                            callback_data=f"{PREFIX_PRICE_WARN}:change",
                        ),
                    ],
                ],
            )
            kwargs: dict[str, Any] = {"price": value}
            if "sqm" in warn:
                area = _sale_area_from_draft(draft)
                if area:
                    kwargs["sqm"] = int(value / area)
            await message.answer(t(lang, warn, **kwargs), reply_markup=kb)
            return

    set_draft_value(draft, step.store_path, value)
    await _append_history(state, step_key)
    await state.update_data(draft=draft, current_step_key=step_key)
    await _advance_after_step(message.bot, message.chat.id, state, lang, step_key, draft)


async def handle_contact_phone(message: Message, state: FSMContext, lang: str) -> None:
    if not message.contact or not message.from_user:
        return
    if message.contact.user_id != message.from_user.id:
        await message.answer(t(lang, "registration.need_button"))
        return
    data = await state.get_data()
    if data.get("current_step_key") != "contact_phone_input":
        return
    ok, value, err_key = normalize_phone_from_contact(message.contact.phone_number)
    if not ok:
        await message.answer(t(lang, err_key or "error.phone.invalid"))
        return
    draft = data.get("draft") or {}
    draft["contact_phone"] = value
    await _append_history(state, "contact_phone_input")
    await state.update_data(draft=draft, current_step_key="contact_phone_input")
    await _advance_after_step(message.bot, message.chat.id, state, lang, "contact_phone_input", draft)


def normalize_phone_from_contact(raw: str) -> tuple[bool, str | None, str | None]:
    from bot.flows.validators import normalize_kz_phone

    return normalize_kz_phone(raw, accept_telegram_e164=True)


async def handle_price_warn_callback(cb: CallbackQuery, state: FSMContext, lang: str) -> None:
    if not cb.data or not cb.message:
        await cb.answer()
        return
    action = cb.data.split(":")[-1]
    data = await state.get_data()
    draft = data.get("draft") or {}
    pending = data.get("_pending_price")
    if action == "change":
        await state.update_data(_pending_price=None, _price_warn_key=None)
        await state.set_state(PostingFSM.step)
        await cb.message.edit_reply_markup(reply_markup=None)
        await cb.answer()
        await show_current_step(
            cb.bot,
            cb.message.chat.id,
            state,
            lang,
            "price",
        )
        return
    if action == "ok" and pending is not None:
        set_draft_value(draft, "price", int(pending))
        await _append_history(state, "price")
        await state.update_data(
            draft=draft,
            _pending_price=None,
            _price_warn_key=None,
            current_step_key="price",
        )
        await cb.message.edit_reply_markup(reply_markup=None)
        await cb.answer()
        await state.set_state(PostingFSM.step)
        await _advance_after_step(cb.bot, cb.message.chat.id, state, lang, "price", draft)


async def handle_photos_message(
    message: Message,
    state: FSMContext,
    lang: str,
    album_messages: list[Message] | None = None,
) -> None:
    data = await state.get_data()
    if data.get("current_step_key") != "photos":
        return
    draft = data.get("draft") or {}
    photos: list[dict[str, Any]] = list(draft.get("photos") or [])
    batch = album_messages if album_messages else [message]
    added = 0
    for msg in batch:
        parsed = _extract_photo_payload(msg)
        if parsed is None:
            continue
        unique = parsed["tg_file_unique_id"]
        if any(p.get("tg_file_unique_id") == unique for p in photos):
            continue
        if len(photos) >= MAX_PHOTOS:
            break
        photos.append(parsed)
        added += 1

    if added == 0:
        await message.answer(t(lang, "photos.invalid"))
        return

    draft["photos"] = photos
    await state.update_data(draft=draft, current_step_key="photos")
    await _append_history(state, "photos")
    # Auto-advance: no "accepted N/10" spam, no need to press Done.
    await _advance_after_step(message.bot, message.chat.id, state, lang, "photos", draft)


def _extract_photo_payload(msg: Message) -> dict[str, Any] | None:
    if msg.photo:
        largest = msg.photo[-1]
        return {
            "tg_file_id": largest.file_id,
            "tg_file_unique_id": largest.file_unique_id,
            "width": largest.width,
            "height": largest.height,
        }
    if msg.document and (msg.document.mime_type or "") in _VALID_PHOTO_MIME:
        if (msg.document.file_size or 0) > 10 * 1024 * 1024:
            return None
        return {
            "tg_file_id": msg.document.file_id,
            "tg_file_unique_id": msg.document.file_unique_id,
            "width": None,
            "height": None,
        }
    return None


async def handle_photos_done(message: Message, state: FSMContext, lang: str) -> None:
    data = await state.get_data()
    draft = data.get("draft") or {}
    photos = draft.get("photos") or []
    if not photos:
        await message.answer(t(lang, "photos.need_one"))
        return
    await _append_history(state, "photos")
    await state.update_data(draft=draft, current_step_key="photos")
    await _advance_after_step(message.bot, message.chat.id, state, lang, "photos", draft)


async def handle_photos_reset(message: Message, state: FSMContext, lang: str) -> None:
    data = await state.get_data()
    draft = data.get("draft") or {}
    draft["photos"] = []
    await state.update_data(draft=draft)
    await message.answer(t(lang, "photos.reset_done"))


async def handle_nav_callback(cb: CallbackQuery, state: FSMContext, lang: str) -> None:
    if not cb.data or not cb.message:
        await cb.answer()
        return
    action = cb.data.split(":")[-1]
    await cb.answer()
    if action == "back":
        await handle_nav_back(cb.message, state, lang)
    elif action == "skip":
        await handle_nav_skip(cb.message, state, lang)
    elif action == "cancel":
        await handle_nav_cancel(cb.message, state, lang)


async def handle_nav_back(message: Message, state: FSMContext, lang: str) -> None:
    data = await state.get_data()
    history: list[str] = list(data.get("step_history") or [])
    if not history:
        return
    prev_key = history.pop()
    draft = data.get("draft") or {}
    step = get_step(prev_key)
    _clear_step_value(draft, step)
    await state.update_data(step_history=history, draft=draft, current_step_key=prev_key)
    await show_current_step(message.bot, message.chat.id, state, lang, prev_key)


async def handle_nav_skip(message: Message, state: FSMContext, lang: str) -> None:
    data = await state.get_data()
    step_key = data.get("current_step_key")
    if not step_key:
        return
    step = get_step(step_key)
    if not step.skippable:
        return
    draft = data.get("draft") or {}
    await _append_history(state, step_key)
    await state.update_data(draft=draft, current_step_key=step_key)
    await _advance_after_step(message.bot, message.chat.id, state, lang, step_key, draft)


async def handle_nav_cancel(message: Message, state: FSMContext, lang: str) -> None:
    await state.set_state(PostingFSM.cancel_confirm)
    await message.answer(t(lang, "cancel_confirm.text"), reply_markup=cancel_confirm_keyboard(lang))


async def handle_cancel_confirm(message: Message, state: FSMContext, lang: str, *, confirmed: bool) -> None:
    if not confirmed:
        data = await state.get_data()
        step_key = data.get("current_step_key") or "deal_type"
        await state.set_state(PostingFSM.step)
        await show_current_step(message.bot, message.chat.id, state, lang, step_key)
        return
    data = await state.get_data()
    step_key = data.get("current_step_key")
    if message.from_user:
        emit(
            "post_abandoned",
            message.from_user.id,
            step=str(step_key) if step_key else None,
        )
    await state.clear()
    name = message.from_user.first_name if message.from_user else ""
    await message.answer(t(lang, "registration.greeting", name=name), reply_markup=main_menu_keyboard(lang))


async def show_preview(bot: Bot, chat_id: int, draft: dict[str, Any], lang: str) -> None:
    from bot.config import get_settings
    from bot.render.publish import preview_listing

    settings = get_settings()
    post_lang = settings.channel_post_lang
    html_text = build_post_html(draft, lang=post_lang, code=None, include_id=False)
    await bot.send_message(chat_id, t(lang, "preview.title"))
    await preview_listing(bot, chat_id, draft, html_text)
    await bot.send_message(
        chat_id,
        t(lang, "preview.actions"),
        reply_markup=preview_keyboard(lang),
    )


def get_stored_for_step(draft: dict[str, Any], step: Step) -> Any:
    from bot.flows.steps import get_draft_value

    return get_draft_value(draft, step.store_path)


async def _advance_after_step(
    bot: Bot,
    chat_id: int,
    state: FSMContext,
    lang: str,
    completed_key: str,
    draft: dict[str, Any],
) -> None:
    data = await state.get_data()
    if data.get("editing_from_preview"):
        await state.update_data(editing_from_preview=False, draft=draft)
        await state.set_state(PostingFSM.preview)
        await show_preview(bot, chat_id, draft, lang)
        return

    nxt = next_step(draft, completed_key)
    if nxt is None:
        await state.set_state(PostingFSM.preview)
        await show_preview(bot, chat_id, draft, lang)
        return
    await show_current_step(bot, chat_id, state, lang, nxt.key)


async def _append_history(state: FSMContext, step_key: str) -> None:
    data = await state.get_data()
    history: list[str] = list(data.get("step_history") or [])
    history.append(step_key)
    await state.update_data(step_history=history)


async def _reask_step(message: Message, state: FSMContext, lang: str, step_key: str) -> None:
    step = get_step(step_key)
    current_n, total = step_progress((await state.get_data()).get("draft") or {}, step_key)
    prompt = resolve_prompt_key(step, (await state.get_data()).get("draft") or {})
    await message.answer(
        f"{t(lang, 'step_progress', current=current_n, total=total)}\n\n{t(lang, prompt)}",
    )


def _wrong_key_for_step(step: Step) -> str:
    if step.input_type in {"number", "integer"}:
        return "wrong_input.number"
    if step.input_type == "photos":
        return "wrong_input.photos"
    return "wrong_input.text"


def _clear_step_value(draft: dict[str, Any], step: Step) -> None:
    from bot.flows.steps import get_draft_value

    if step.key == "contact_phone":
        draft.pop("contact_phone", None)
        draft.pop("_contact_phone_mode", None)
        return
    parts = step.store_path.split(".")
    if len(parts) == 1:
        draft.pop(parts[0], None)
        return
    parent = draft.get(parts[0])
    if isinstance(parent, dict):
        parent.pop(parts[1], None)


def _sale_area_from_draft(draft: dict[str, Any]) -> float | None:
    from bot.flows.steps import _sale_area_sqm

    return _sale_area_sqm(draft)


def choice_callback_filter(callback_data: str) -> bool:
    return callback_data.startswith(f"{PREFIX_CHOICE}:")


def multi_callback_filter(callback_data: str) -> bool:
    return callback_data.startswith(f"{PREFIX_MULTI}:")


def extra_callback_filter(callback_data: str) -> bool:
    return callback_data.startswith(f"{PREFIX_EXTRA}:")


def price_warn_callback_filter(callback_data: str) -> bool:
    return callback_data.startswith(f"{PREFIX_PRICE_WARN}:")


def nav_callback_filter(callback_data: str) -> bool:
    return callback_data.startswith(f"{PREFIX_NAV}:")