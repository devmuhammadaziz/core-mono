from __future__ import annotations

_refs: dict[str, tuple[int, int]] = {}


def remember(listing_id: str, chat_id: int, message_id: int) -> None:
    if listing_id and chat_id and message_id:
        _refs[listing_id] = (int(chat_id), int(message_id))


def recall(listing_id: str) -> tuple[int, int] | None:
    return _refs.get(listing_id)


def ref_from_listing(listing: dict[str, object], listing_id: str) -> tuple[int, int] | None:
    raw = listing.get("moderationMessage")
    if isinstance(raw, dict):
        chat_id = raw.get("chatId")
        message_id = raw.get("messageId")
        if isinstance(chat_id, int) and isinstance(message_id, int):
            return chat_id, message_id
    return recall(listing_id)
