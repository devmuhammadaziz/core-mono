from __future__ import annotations

from typing import Any

from aiogram import F, Router
from aiogram.filters import CommandStart
from aiogram.fsm.context import FSMContext
from aiogram.types import CallbackQuery, Message

from bot.api_client import ApiClient, ApiError
from bot.flows.engine import start_posting
from bot.services.events import emit
from bot.flows.validators import normalize_kz_phone
from bot.i18n import t
from bot.keyboards import language_keyboard, main_menu_keyboard, share_phone_keyboard
from bot.states import RegistrationFSM, WebAuthFSM

router = Router(name="start")

_PENDING_POST_KEY = "_pending_post_after_register"
_WEB_AUTH_TOKEN_KEY = "_web_auth_token"


def _lang_from_user(api_user: dict[str, Any] | None, data_lang: str | None = None) -> str:
    if data_lang in ("ru", "kk"):
        return data_lang
    if isinstance(api_user, dict) and api_user.get("language") in ("ru", "kk"):
        return str(api_user["language"])
    return "ru"


def _is_registered(api_user: dict[str, Any] | None) -> bool:
    return bool(isinstance(api_user, dict) and api_user.get("phoneVerified"))


def _parse_auth_token(deep: str) -> str | None:
    if not deep.startswith("auth_"):
        return None
    token = deep[len("auth_") :].strip()
    if len(token) < 20 or len(token) > 128:
        return None
    return token


@router.message(CommandStart())
async def cmd_start(
    message: Message,
    state: FSMContext,
    api: ApiClient,
    api_user: dict[str, Any] | None = None,
) -> None:
    assert message.from_user
    emit("start", message.from_user.id)
    deep = ""
    if message.text and len(message.text.split(maxsplit=1)) > 1:
        deep = message.text.split(maxsplit=1)[1].strip()

    auth_token = _parse_auth_token(deep) if deep.lower().startswith("auth_") else None

    if auth_token:
        lang = _lang_from_user(api_user)
        await state.set_state(WebAuthFSM.phone)
        await state.update_data({_WEB_AUTH_TOKEN_KEY: auth_token, "reg_lang": lang})
        await message.answer(
            t(lang, "web_auth.ask_phone"),
            reply_markup=share_phone_keyboard(lang),
        )
        return

    want_post = deep.lower() in ("ch", "post", "posting")

    if _is_registered(api_user):
        lang = _lang_from_user(api_user)
        name = api_user.get("firstName") or message.from_user.first_name or ""
        await message.answer(
            t(lang, "registration.greeting", name=name),
            reply_markup=main_menu_keyboard(lang),
        )
        if want_post:
            await start_posting(message, state, lang, api_user, bot=message.bot)
        return

    await state.set_state(RegistrationFSM.language)
    await state.update_data({_PENDING_POST_KEY: want_post})
    await message.answer(t("ru", "language.pick"), reply_markup=language_keyboard())


@router.message(WebAuthFSM.phone, F.contact)
async def on_web_auth_contact(
    message: Message,
    state: FSMContext,
    api: ApiClient,
) -> None:
    assert message.from_user and message.contact
    data = await state.get_data()
    lang = _lang_from_user(None, data.get("reg_lang"))
    token = str(data.get(_WEB_AUTH_TOKEN_KEY) or "")

    if message.contact.user_id != message.from_user.id:
        await message.answer(
            t(lang, "registration.need_button"),
            reply_markup=share_phone_keyboard(lang),
        )
        return

    if not token:
        await state.clear()
        await message.answer(t(lang, "web_auth.expired"))
        return

    ok, phone, err = normalize_kz_phone(
        message.contact.phone_number,
        accept_telegram_e164=True,
    )
    if not ok:
        await message.answer(t(lang, err or "error.phone.invalid"))
        return

    try:
        result = await api.complete_web_auth(
            token=token,
            telegram_id=message.from_user.id,
            phone=str(phone),
            username=message.from_user.username,
            first_name=message.from_user.first_name,
            last_name=message.from_user.last_name,
        )
    except ApiError as exc:
        await state.clear()
        if exc.code in {"TOKEN_EXPIRED", "TOKEN_USED"} or exc.status == 410:
            await message.answer(t(lang, "web_auth.expired"))
        else:
            await message.answer(t(lang, "error.api.unavailable"))
        return

    await state.clear()
    payload = result.get("data") if isinstance(result.get("data"), dict) else result
    status = str(payload.get("status") or "")
    if status == "conflict":
        await message.answer(t(lang, "web_auth.conflict"))
        return
    if status == "ready":
        await message.answer(t(lang, "web_auth.success"), reply_markup=main_menu_keyboard(lang))
        return
    await message.answer(t(lang, "error.api.unavailable"))


@router.message(WebAuthFSM.phone, F.text)
async def on_web_auth_text(message: Message, state: FSMContext) -> None:
    data = await state.get_data()
    lang = _lang_from_user(None, data.get("reg_lang"))
    await message.answer(
        t(lang, "web_auth.ask_phone"),
        reply_markup=share_phone_keyboard(lang),
    )


@router.callback_query(RegistrationFSM.language, F.data.startswith("lang:"))
async def on_language_picked(
    callback: CallbackQuery,
    state: FSMContext,
    api: ApiClient,
) -> None:
    if not callback.data or not callback.from_user:
        await callback.answer()
        return
    lang = callback.data.split(":")[-1]
    if lang not in ("ru", "kk"):
        lang = "ru"

    try:
        await api.patch_user(callback.from_user.id, language=lang)
    except ApiError:
        pass

    await state.update_data(reg_lang=lang)
    await state.set_state(RegistrationFSM.phone)
    await callback.answer()
    if callback.message:
        await callback.message.edit_reply_markup(reply_markup=None)
        await callback.message.answer(
            t(lang, "registration.welcome"),
            reply_markup=share_phone_keyboard(lang),
        )


@router.message(RegistrationFSM.phone, F.contact)
async def on_contact_shared(
    message: Message,
    state: FSMContext,
    api: ApiClient,
) -> None:
    assert message.from_user and message.contact
    reg_data = await state.get_data()
    if reg_data.get("_settings_phone_change"):
        from bot.routers.settings import apply_phone_change_from_contact

        await apply_phone_change_from_contact(message, state, api, reg_data.get("reg_lang", "ru"))
        return
    if message.contact.user_id != message.from_user.id:
        data = await state.get_data()
        lang = _lang_from_user(None, data.get("reg_lang"))
        await message.answer(t(lang, "registration.need_button"))
        return

    data = await state.get_data()
    lang = _lang_from_user(None, data.get("reg_lang"))

    ok, phone, err = normalize_kz_phone(
        message.contact.phone_number,
        accept_telegram_e164=True,
    )
    if not ok:
        await message.answer(t(lang, err or "error.phone.invalid"))
        return

    try:
        await api.register_user(
            message.from_user.id,
            phone=str(phone),
            language=lang,
        )
    except ApiError as exc:
        if exc.code == "VALIDATION_ERROR":
            await message.answer(t(lang, "error.phone.invalid"))
        else:
            await message.answer(t(lang, "error.api.unavailable"))
        return

    emit("registered", message.from_user.id)
    await message.answer(t(lang, "registration.done"), reply_markup=main_menu_keyboard(lang))
    pending_post = data.get(_PENDING_POST_KEY)
    await state.clear()

    user = await api.get_user(message.from_user.id)
    if pending_post:
        await start_posting(message, state, lang, user, bot=message.bot)


@router.message(RegistrationFSM.phone, F.text)
async def on_phone_text_instead(message: Message, state: FSMContext) -> None:
    data = await state.get_data()
    lang = _lang_from_user(None, data.get("reg_lang"))
    await message.answer(
        t(lang, "registration.welcome"),
        reply_markup=share_phone_keyboard(lang),
    )


async def setup_bot_commands(bot: Any) -> None:
    from aiogram.types import BotCommand

    await bot.set_my_commands(
        [
            BotCommand(command="start", description="Start"),
            BotCommand(command="post", description="Post listing"),
            BotCommand(command="mylistings", description="My listings"),
            BotCommand(command="settings", description="Settings"),
            BotCommand(command="help", description="Help"),
            BotCommand(command="cancel", description="Cancel"),
        ],
        language_code="ru",
    )
    await bot.set_my_commands(
        [
            BotCommand(command="start", description="Бастау"),
            BotCommand(command="post", description="Хабарландыру"),
            BotCommand(command="mylistings", description="Менің хабарландыруларым"),
            BotCommand(command="settings", description="Баптаулар"),
            BotCommand(command="help", description="Көмек"),
            BotCommand(command="cancel", description="Болдырмау"),
        ],
        language_code="kk",
    )
