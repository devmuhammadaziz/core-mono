from __future__ import annotations

from typing import Any


def draft_to_api(draft: dict[str, Any], *, telegram_username: str | None = None) -> dict[str, Any]:
    photos = []
    for photo in draft.get("photos") or []:
        if not isinstance(photo, dict):
            continue
        photos.append(
            {
                "tgFileId": photo.get("tg_file_id") or photo.get("tgFileId"),
                "tgFileUniqueId": photo.get("tg_file_unique_id") or photo.get("tgFileUniqueId"),
                "width": photo.get("width"),
                "height": photo.get("height"),
            },
        )

    username = draft.get("telegram_username") or telegram_username
    show_username = bool(draft.get("show_username"))

    payload: dict[str, Any] = {
        "dealType": draft.get("deal_type") or draft.get("dealType"),
        "propertyType": draft.get("property_type") or draft.get("propertyType"),
        "ownerType": draft.get("owner_type") or draft.get("ownerType"),
        "city": draft.get("city") or "astana",
        "district": draft.get("district"),
        "address": draft.get("address"),
        "photos": photos,
        "details": dict(draft.get("details") or {}),
        "price": int(draft.get("price")),
        "contactPhone": draft.get("contact_phone") or draft.get("contactPhone"),
        "whatsapp": bool(draft.get("whatsapp")),
        "showUsername": show_username,
    }

    if draft.get("complex"):
        payload["complex"] = draft["complex"]
    if draft.get("deposit") is not None:
        payload["deposit"] = int(draft["deposit"])
    if draft.get("description"):
        payload["description"] = draft["description"]
    if show_username and username:
        payload["telegramUsername"] = str(username).lstrip("@")

    return payload


def listing_to_draft(listing: dict[str, Any]) -> dict[str, Any]:
    photos = []
    for photo in listing.get("photos") or []:
        if not isinstance(photo, dict):
            continue
        item: dict[str, Any] = {
            "tg_file_id": photo.get("tgFileId"),
            "tg_file_unique_id": photo.get("tgFileUniqueId"),
            "width": photo.get("width"),
            "height": photo.get("height"),
        }
        if photo.get("url"):
            item["url"] = photo.get("url")
        photos.append(item)

    draft: dict[str, Any] = {
        "deal_type": listing.get("dealType"),
        "property_type": listing.get("propertyType"),
        "owner_type": listing.get("ownerType"),
        "city": listing.get("city") or "astana",
        "district": listing.get("district"),
        "address": listing.get("address"),
        "complex": listing.get("complex"),
        "photos": photos,
        "details": dict(listing.get("details") or {}),
        "price": listing.get("price"),
        "deposit": listing.get("deposit"),
        "description": listing.get("description"),
        "contact_phone": listing.get("contactPhone"),
        "whatsapp": listing.get("whatsapp", False),
        "show_username": bool(listing.get("telegramUsername")),
        "telegram_username": listing.get("telegramUsername"),
    }
    return draft