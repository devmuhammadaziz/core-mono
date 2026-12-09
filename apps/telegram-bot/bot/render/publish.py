from __future__ import annotations

import logging
from typing import Any

from aiogram import Bot
from aiogram.exceptions import TelegramBadRequest
from aiogram.types import (
    InlineKeyboardButton,
    InlineKeyboardMarkup,
    InputMediaPhoto,
    InputRichBlockPhoto,
    InputRichBlockSlideshow,
    InputRichMessage,
    InputRichMessageMedia,
    LinkPreviewOptions,
    ReplyParameters,
)

from bot.config import AlbumButtonMode, Settings, get_settings
from bot.i18n import t
from bot.render.post import shorten_post_html, visible_text_length

logger = logging.getLogger(__name__)

CAPTION_LIMIT = 1024
TEXT_LIMIT = 4096
RICH_TEXT_LIMIT = 32000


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
) -> list[int]:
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
) -> list[int]:
    settings = get_settings()
    body = html_text
    if visible_text_length(body) > RICH_TEXT_LIMIT:
        body = shorten_post_html(body, max_visible=RICH_TEXT_LIMIT)

    photos = _photo_file_ids(draft)
    markup = channel_button_markup(settings, lang=lang) if with_channel_button else None
    reply_params = ReplyParameters(message_id=reply_to) if reply_to else None

    # Preferred: official Rich Message slideshow carousel (Bot API sendRichMessage).
    if photos:
        try:
            return await _publish_rich_slideshow(
                bot,
                chat_id,
                photos=photos,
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
                    photos=photos,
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
        photos=photos,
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
) -> list[int]:
    rich = build_rich_listing_message(photos, body_html)
    sent = await bot.send_rich_message(
        chat_id=chat_id,
        rich_message=rich,
        reply_markup=reply_markup,
        reply_parameters=reply_parameters,
    )
    return [sent.message_id]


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
) -> list[int]:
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
    return [sent.message_id]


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
    photos: list[str],
    body: str,
    settings: Settings,
    button_mode: AlbumButtonMode,
    with_channel_button: bool,
    markup: InlineKeyboardMarkup | None,
    reply_to: int | None,
    lang: str,
) -> list[int]:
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
        return [msg.message_id]

    visible_len = visible_text_length(body)
    message_ids: list[int] = []

    if visible_len <= CAPTION_LIMIT:
        if len(photos) == 1:
            sent = await bot.send_photo(
                chat_id,
                photos[0],
                caption=body,
                reply_markup=markup,
                reply_to_message_id=reply_to,
            )
            return [sent.message_id]

        caption = body
        if with_channel_button and button_mode == AlbumButtonMode.FOOTER_LINK:
            caption = f"{body}\n\n{footer_link_line(settings, lang=lang)}"

        media = [
            InputMediaPhoto(media=photos[0], caption=caption, parse_mode="HTML"),
        ]
        media.extend(InputMediaPhoto(media=file_id) for file_id in photos[1:])
        msgs = await bot.send_media_group(chat_id, media, reply_to_message_id=reply_to)
        message_ids.extend(m.message_id for m in msgs)

        if with_channel_button and button_mode == AlbumButtonMode.EXTRA_MESSAGE:
            hint = await bot.send_message(
                chat_id,
                "👇",
                reply_markup=markup,
                reply_to_message_id=message_ids[0],
            )
            message_ids.append(hint.message_id)
        return message_ids

    if len(photos) == 1:
        sent_photo = await bot.send_photo(
            chat_id,
            photos[0],
            reply_to_message_id=reply_to,
        )
        message_ids.append(sent_photo.message_id)
    else:
        media = [InputMediaPhoto(media=file_id) for file_id in photos]
        msgs = await bot.send_media_group(chat_id, media, reply_to_message_id=reply_to)
        message_ids.extend(m.message_id for m in msgs)

    sent_text = await bot.send_message(
        chat_id,
        body,
        reply_markup=markup,
        reply_to_message_id=message_ids[0],
        link_preview_options=LinkPreviewOptions(is_disabled=True),
    )
    message_ids.append(sent_text.message_id)
    return message_ids


def _photo_file_ids(draft: dict[str, Any]) -> list[str]:
    photos = draft.get("photos") or []
    ids: list[str] = []
    for item in photos:
        if not isinstance(item, dict):
            continue
        file_id = item.get("tg_file_id") or item.get("tgFileId")
        if file_id:
            ids.append(str(file_id))
    return ids[:10]
