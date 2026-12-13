from __future__ import annotations

import logging
from typing import Any, NamedTuple

import httpx
from aiogram import Bot
from aiogram.exceptions import TelegramBadRequest
from aiogram.types import (
    BufferedInputFile,
    InlineKeyboardButton,
    InlineKeyboardMarkup,
    InputMediaPhoto,
    InputRichBlockPhoto,
    InputRichBlockSlideshow,
    InputRichMessage,
    InputRichMessageMedia,
    LinkPreviewOptions,
    Message,
    ReplyParameters,
)

from bot.config import AlbumButtonMode, Settings, get_settings
from bot.i18n import t
from bot.render.post import shorten_post_html, visible_text_length

logger = logging.getLogger(__name__)

CAPTION_LIMIT = 1024
TEXT_LIMIT = 4096
RICH_TEXT_LIMIT = 32000

PhotoMedia = str | BufferedInputFile


class PublishResult(NamedTuple):
    message_ids: list[int]
    file_ids: list[str]


def channel_button_markup(settings: Settings, *, lang: str) -> InlineKeyboardMarkup:
    url = f"https://t.me/{settings.bot_username}?start=ch"
    label = t(lang, "main_menu.post")
    return InlineKeyboardMarkup(
        inline_keyboard=[
            [InlineKeyboardButton(text=label, url=url)],
        ],
    )


def footer_link_line(settings: Settings, *, lang: str) -> str:
    url = f"https://t.me/{settings.bot_username}?start=ch"
    label = t(lang, "main_menu.post")
    return f'➕ <a href="{url}">{label}</a>'


async def preview_listing(
    bot: Bot,
    chat_id: int,
    draft: dict[str, Any],
    html_text: str,
    *,
    reply_to: int | None = None,
) -> PublishResult:
    settings = get_settings()
    return await publish_listing(
        bot,
        chat_id,
        draft,
        html_text,
        button_mode=settings.album_button_mode,
        with_channel_button=False,
        reply_to=reply_to,
    )


async def publish_listing(
    bot: Bot,
    chat_id: int,
    draft: dict[str, Any],
    html_text: str,
    *,
    button_mode: AlbumButtonMode,
    with_channel_button: bool,
    reply_to: int | None = None,
    lang: str = "ru",
) -> PublishResult:
    settings = get_settings()
    body = html_text
    if visible_text_length(body) > RICH_TEXT_LIMIT:
        body = shorten_post_html(body, max_visible=RICH_TEXT_LIMIT)

    expected = _draft_photo_count(draft)
    photos = await _resolve_photo_media(draft, settings)
    if expected > 0 and not photos:
        raise RuntimeError(f"failed to resolve {expected} listing photo(s) for Telegram publish")

    markup = channel_button_markup(settings, lang=lang) if with_channel_button else None
    reply_params = ReplyParameters(message_id=reply_to) if reply_to else None

    # Rich <tg-slideshow> carousel needs Telegram file_ids (not raw bytes).
    # Web listings arrive as downloaded bytes — upload once to mint file_ids, then publish rich.
    file_ids = (
        await _ensure_telegram_file_ids(bot, photos, stash_chat_id=settings.admin_chat_id)
        if photos
        else []
    )

    if file_ids:
        try:
            return await _publish_rich_slideshow(
                bot,
                chat_id,
                photos=file_ids,
                body_html=body,
                reply_markup=markup,
                reply_parameters=reply_params,
            )
        except TelegramBadRequest as exc:
            logger.warning(
                "HTML rich slideshow failed (%s); trying block slideshow",
                exc,
            )
            try:
                return await _publish_rich_blocks(
                    bot,
                    chat_id,
                    photos=file_ids,
                    body_html=body,
                    reply_markup=markup,
                    reply_parameters=reply_params,
                )
            except TelegramBadRequest:
                logger.exception(
                    "Block rich slideshow failed; falling back to media album",
                )

    return await _publish_legacy_album(
        bot,
        chat_id,
        photos=file_ids or photos,
        body=body,
        settings=settings,
        button_mode=button_mode,
        with_channel_button=with_channel_button,
        markup=markup,
        reply_to=reply_to,
        lang=lang,
    )


async def _publish_rich_slideshow(
    bot: Bot,
    chat_id: int,
    *,
    photos: list[str],
    body_html: str,
    reply_markup: InlineKeyboardMarkup | None,
    reply_parameters: ReplyParameters | None,
) -> PublishResult:
    rich = build_rich_listing_message(photos, body_html)
    sent = await bot.send_rich_message(
        chat_id=chat_id,
        rich_message=rich,
        reply_markup=reply_markup,
        reply_parameters=reply_parameters,
    )
    return PublishResult(message_ids=[sent.message_id], file_ids=list(photos))


def to_rich_html(body_html: str) -> str:
    """Rich Message HTML collapses whitespace — convert \\n to <br/> like a real post."""
    text = body_html.replace("\r\n", "\n").replace("\r", "\n")
    # Classic expandable captions are not reliable in rich HTML; keep the text.
    text = text.replace("<blockquote expandable>", "<blockquote>").replace(
        "</blockquote>",
        "</blockquote>",
    )
    lines = text.split("\n")
    pieces: list[str] = []
    for index, line in enumerate(lines):
        is_last = index == len(lines) - 1
        if line.strip() == "":
            if not is_last:
                pieces.append("<br/>")
            continue
        pieces.append(line if is_last else f"{line}<br/>")
    return "".join(pieces)


def build_rich_listing_message(photos: list[str], body_html: str) -> InputRichMessage:
    """Build a Rich Message with an official <tg-slideshow> carousel + listing HTML."""
    media: list[InputRichMessageMedia] = []
    parts: list[str] = []

    if len(photos) >= 2:
        slides: list[str] = []
        for index, file_id in enumerate(photos[:10]):
            media_id = f"p{index}"
            slides.append(f'<img src="tg://photo?id={media_id}">')
            media.append(
                InputRichMessageMedia(
                    id=media_id,
                    media=InputMediaPhoto(media=file_id, parse_mode=None),
                ),
            )
        parts.append(f"<tg-slideshow>{''.join(slides)}</tg-slideshow>")
    elif len(photos) == 1:
        media.append(
            InputRichMessageMedia(
                id="p0",
                media=InputMediaPhoto(media=photos[0], parse_mode=None),
            ),
        )
        parts.append('<img src="tg://photo?id=p0">')

    parts.append(to_rich_html(body_html))
    return InputRichMessage(html="".join(parts), media=media or None)


async def _publish_rich_blocks(
    bot: Bot,
    chat_id: int,
    *,
    photos: list[str],
    body_html: str,
    reply_markup: InlineKeyboardMarkup | None,
    reply_parameters: ReplyParameters | None,
) -> PublishResult:
    """Block-based carousel: slideshow first, listing HTML as a follow-up is avoided —
    we put listing text after the slideshow using html mode with embedded media ids.
    """
    # Re-encode as HTML using figure tags (some clients prefer this form).
    media: list[InputRichMessageMedia] = []
    slides: list[str] = []
    for index, file_id in enumerate(photos[:10]):
        media_id = f"p{index}"
        slides.append(
            f'<figure><img src="tg://photo?id={media_id}"></figure>',
        )
        media.append(
            InputRichMessageMedia(
                id=media_id,
                media=InputMediaPhoto(media=file_id, parse_mode=None),
            ),
        )

    if len(photos) >= 2:
        media_html = f"<tg-slideshow>{''.join(slides)}</tg-slideshow>"
    else:
        media_html = slides[0] if slides else ""

    rich = InputRichMessage(
        html=f"{media_html}{to_rich_html(body_html)}",
        media=media or None,
    )
    sent = await bot.send_rich_message(
        chat_id=chat_id,
        rich_message=rich,
        reply_markup=reply_markup,
        reply_parameters=reply_parameters,
    )
    return PublishResult(message_ids=[sent.message_id], file_ids=list(photos))


def build_rich_listing_blocks(photos: list[str]) -> InputRichMessage:
    """Pure block slideshow (carousel only)."""
    if len(photos) >= 2:
        return InputRichMessage(
            blocks=[
                InputRichBlockSlideshow(
                    blocks=[
                        InputRichBlockPhoto(
                            photo=InputMediaPhoto(media=file_id, parse_mode=None),
                        )
                        for file_id in photos[:10]
                    ],
                ),
            ],
        )
    if len(photos) == 1:
        return InputRichMessage(
            blocks=[
                InputRichBlockPhoto(
                    photo=InputMediaPhoto(media=photos[0], parse_mode=None),
                ),
            ],
        )
    return InputRichMessage(html="")


async def _publish_legacy_album(
    bot: Bot,
    chat_id: int,
    *,
    photos: list[PhotoMedia],
    body: str,
    settings: Settings,
    button_mode: AlbumButtonMode,
    with_channel_button: bool,
    markup: InlineKeyboardMarkup | None,
    reply_to: int | None,
    lang: str,
) -> PublishResult:
    if visible_text_length(body) > TEXT_LIMIT:
        body = shorten_post_html(body, max_visible=TEXT_LIMIT)

    if not photos:
        msg = await bot.send_message(
            chat_id,
            body,
            reply_markup=markup,
            reply_to_message_id=reply_to,
            link_preview_options=LinkPreviewOptions(is_disabled=True),
        )
        return PublishResult(message_ids=[msg.message_id], file_ids=[])

    visible_len = visible_text_length(body)
    message_ids: list[int] = []
    sent_messages: list[Message] = []

    if visible_len <= CAPTION_LIMIT:
        if len(photos) == 1:
            sent = await bot.send_photo(
                chat_id,
                photos[0],
                caption=body,
                reply_markup=markup,
                reply_to_message_id=reply_to,
            )
            return PublishResult(
                message_ids=[sent.message_id],
                file_ids=_file_ids_from_messages([sent]),
            )

        caption = body
        if with_channel_button and button_mode == AlbumButtonMode.FOOTER_LINK:
            caption = f"{body}\n\n{footer_link_line(settings, lang=lang)}"

        media = [
            InputMediaPhoto(media=photos[0], caption=caption, parse_mode="HTML"),
        ]
        media.extend(InputMediaPhoto(media=item) for item in photos[1:])
        msgs = await bot.send_media_group(chat_id, media, reply_to_message_id=reply_to)
        sent_messages.extend(msgs)
        message_ids.extend(m.message_id for m in msgs)

        if with_channel_button and button_mode == AlbumButtonMode.EXTRA_MESSAGE:
            hint = await bot.send_message(
                chat_id,
                "👇",
                reply_markup=markup,
                reply_to_message_id=message_ids[0],
            )
            message_ids.append(hint.message_id)
        return PublishResult(
            message_ids=message_ids,
            file_ids=_file_ids_from_messages(sent_messages),
        )

    if len(photos) == 1:
        sent_photo = await bot.send_photo(
            chat_id,
            photos[0],
            reply_to_message_id=reply_to,
        )
        sent_messages.append(sent_photo)
        message_ids.append(sent_photo.message_id)
    else:
        media = [InputMediaPhoto(media=item) for item in photos]
        msgs = await bot.send_media_group(chat_id, media, reply_to_message_id=reply_to)
        sent_messages.extend(msgs)
        message_ids.extend(m.message_id for m in msgs)

    sent_text = await bot.send_message(
        chat_id,
        body,
        reply_markup=markup,
        reply_to_message_id=message_ids[0],
        link_preview_options=LinkPreviewOptions(is_disabled=True),
    )
    message_ids.append(sent_text.message_id)
    return PublishResult(
        message_ids=message_ids,
        file_ids=_file_ids_from_messages(sent_messages),
    )


def _draft_photo_count(draft: dict[str, Any]) -> int:
    photos = draft.get("photos") or []
    if not isinstance(photos, list):
        return 0
    return sum(1 for item in photos if isinstance(item, dict))


def _file_ids_from_messages(messages: list[Message]) -> list[str]:
    file_ids: list[str] = []
    for message in messages:
        sizes = message.photo or []
        if not sizes:
            continue
        file_id = sizes[-1].file_id
        if file_id:
            file_ids.append(file_id)
    return file_ids


async def _ensure_telegram_file_ids(
    bot: Bot,
    photos: list[PhotoMedia],
    *,
    stash_chat_id: int,
) -> list[str]:
    """Turn downloaded web bytes into Telegram file_ids so rich slideshow can run.

    Uploads only the BufferedInputFile items to the admin stash chat (silent),
    reads file_ids, deletes the stash messages, and keeps existing file_ids in order.
    """
    if not photos:
        return []
    if all(isinstance(photo, str) for photo in photos):
        return [photo for photo in photos if isinstance(photo, str)]

    resolved: list[str | None] = [None] * len(photos)
    uploads: list[tuple[int, BufferedInputFile]] = []
    for index, photo in enumerate(photos):
        if isinstance(photo, str):
            resolved[index] = photo
        else:
            uploads.append((index, photo))

    stash_ids: list[int] = []
    try:
        if len(uploads) == 1:
            index, photo = uploads[0]
            sent = await bot.send_photo(
                stash_chat_id,
                photo,
                disable_notification=True,
            )
            stash_ids.append(sent.message_id)
            minted = _file_ids_from_messages([sent])
            if not minted:
                raise RuntimeError("stash photo upload returned no file_id")
            resolved[index] = minted[0]
        elif len(uploads) > 1:
            media = [InputMediaPhoto(media=photo) for _, photo in uploads]
            msgs = await bot.send_media_group(
                stash_chat_id,
                media,
                disable_notification=True,
            )
            stash_ids.extend(message.message_id for message in msgs)
            minted = _file_ids_from_messages(list(msgs))
            if len(minted) != len(uploads):
                raise RuntimeError(
                    f"stash album returned {len(minted)} file_ids for {len(uploads)} uploads",
                )
            for (index, _), file_id in zip(uploads, minted, strict=True):
                resolved[index] = file_id
    finally:
        for message_id in stash_ids:
            try:
                await bot.delete_message(stash_chat_id, message_id)
            except Exception:
                logger.warning("could not delete stash photo %s", message_id)

    file_ids = [item for item in resolved if isinstance(item, str) and item]
    if len(file_ids) != len(photos):
        raise RuntimeError(
            f"could not mint Telegram file_ids for all photos ({len(file_ids)}/{len(photos)})",
        )
    return file_ids


def _looks_like_telegram_file_id(value: str) -> bool:
    if not value or value.startswith(("web:", "url:", "/", "http://", "https://", "data:")):
        return False
    return len(value) >= 20


def _media_absolute_url(url: str, settings: Settings) -> str:
    if url.startswith("http://") or url.startswith("https://"):
        return url
    return f"{settings.api_base_url}{url}"


async def _download_listing_photo(url: str, settings: Settings, index: int) -> BufferedInputFile | None:
    absolute = _media_absolute_url(url, settings)
    headers: dict[str, str] = {}
    # Pending/publishing listings are not public — always auth service media fetches.
    if absolute.startswith(settings.api_base_url) or "/api/v1/media/listings/" in absolute:
        headers["X-Service-Token"] = settings.service_token
    try:
        async with httpx.AsyncClient(timeout=30.0) as client:
            response = await client.get(absolute, headers=headers)
            if response.status_code >= 400:
                logger.warning(
                    "photo download failed %s status=%s",
                    absolute,
                    response.status_code,
                )
                return None
            data = response.content
        if not data:
            return None
        return BufferedInputFile(data, filename=f"listing-{index}.jpg")
    except Exception:
        logger.exception("photo download error %s", absolute)
        return None


async def _resolve_photo_media(draft: dict[str, Any], settings: Settings) -> list[PhotoMedia]:
    photos = draft.get("photos") or []
    media: list[PhotoMedia] = []
    for index, item in enumerate(photos):
        if not isinstance(item, dict):
            continue
        file_id = str(item.get("tg_file_id") or item.get("tgFileId") or "")
        url = str(item.get("url") or "")
        if _looks_like_telegram_file_id(file_id):
            media.append(file_id)
            continue
        if url:
            downloaded = await _download_listing_photo(url, settings, index)
            if downloaded is not None:
                media.append(downloaded)
                continue
        logger.warning("skipping photo without usable file_id/url index=%s url=%s", index, url or "-")
    return media[:10]
