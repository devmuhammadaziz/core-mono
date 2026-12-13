from __future__ import annotations

from aiogram.fsm.state import State, StatesGroup


class RegistrationFSM(StatesGroup):
    language = State()
    phone = State()


class WebAuthFSM(StatesGroup):
    phone = State()

