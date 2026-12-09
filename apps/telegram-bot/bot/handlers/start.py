from __future__ import annotations

from aiogram import Router
from aiogram.filters import CommandStart
from aiogram.types import InlineKeyboardButton, InlineKeyboardMarkup, Message

router = Router(name="start")


def welcome_keyboard() -> InlineKeyboardMarkup:
    return InlineKeyboardMarkup(
        inline_keyboard=[
            [
                InlineKeyboardButton(
                    text="Submit a listing",
                    callback_data="listing:submit",
                )
            ],
            [
                InlineKeyboardButton(
                    text="Verify payment receipt",
                    callback_data="payment:verify",
                )
            ],
        ]
    )


@router.message(CommandStart())
async def cmd_start(message: Message) -> None:
    name = message.from_user.full_name if message.from_user else "there"
    await message.answer(
        f"Hello! Welcome to the bot.\n\n"
        f"Glad you're here, {name}. "
        f"Listing submission and payment receipt verification are coming soon.",
        reply_markup=welcome_keyboard(),
    )
