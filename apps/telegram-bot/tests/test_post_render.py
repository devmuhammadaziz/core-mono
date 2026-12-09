from __future__ import annotations

import html

import pytest

from bot.render.post import build_post_html


def _apt_rent_draft(**overrides: object) -> dict:
    draft: dict = {
        "deal_type": "rent",
        "property_type": "apartment",
        "owner_type": "owner",
        "city": "astana",
        "district": "esil",
        "address": "ул. Сауран 64",
        "complex": "ЖК Green Quarter",
        "price": 245_000,
        "deposit": 245_000,
        "description": "Функциональная планировка & вид во двор",
        "contact_phone": "+77771234567",
        "whatsapp": True,
        "show_username": True,
        "telegram_username": "tenant_user",
        "details": {
            "rooms": 2,
            "area_total": 62,
            "kitchen_area": 14,
            "floor": 9,
            "floors_total": 21,
            "building_type": "monolith",
            "year_built": 2020,
            "ceiling_height": 3.1,
            "condition": "euro",
            "furnished": "none",
            "appliances": ["dishwasher", "washer"],
            "amenities": ["elevator", "parking"],
            "min_term": "6",
            "utilities_included": "no",
            "pets": "no",
            "children": "yes",
            "available_from": "2026-12-22",
        },
    }
    draft.update(overrides)
    return draft


def test_rent_apartment_hashtags_and_title() -> None:
    text = build_post_html(_apt_rent_draft(), lang="ru", code="AD-TEST", include_id=True)
    assert "#аренда" in text
    assert "#квартира" in text
    assert "#Есиль" in text
    assert "#2комнатная" in text
    assert "Сдаётся 2-комнатная квартира" in text
    assert "🆔" not in text
    assert "AD-TEST" not in text


def test_escapes_ampersand_in_description() -> None:
    text = build_post_html(_apt_rent_draft(), lang="ru", code=None, include_id=False)
    assert "&amp;" in text
    raw = html.unescape(text)
    assert " & " in raw


def test_omits_kitchen_when_missing() -> None:
    draft = _apt_rent_draft()
    draft["details"] = dict(draft["details"])
    draft["details"].pop("kitchen_area")
    text = build_post_html(draft, lang="ru", code=None, include_id=False)
    assert "кухня" not in text


def test_sale_apartment_price_per_sqm() -> None:
    draft = _apt_rent_draft(
        deal_type="sale",
        price=45_000_000,
        deposit=None,
        details={
            "rooms": 2,
            "area_total": 62,
            "floor": 5,
            "floors_total": 12,
            "building_type": "brick",
            "condition": "good",
            "furnished": "partial",
            "bargain": "possible",
            "documents": "ready",
            "encumbrance": "no",
            "mortgage": "yes",
        },
    )
    draft.pop("deposit")
    text = build_post_html(draft, lang="ru", code=None, include_id=False)
    assert "Продаётся" in text
    assert "за м²" in text
    assert "#продажа" in text


def test_house_rent_land() -> None:
    house = build_post_html(
        {
            "deal_type": "rent",
            "property_type": "house",
            "owner_type": "owner",
            "district": "nura",
            "address": "ул. Кенесары 10",
            "price": 800_000,
            "contact_phone": "+77770001122",
            "whatsapp": False,
            "details": {
                "rooms_count": 5,
                "house_area": 180,
                "land_area": 8,
                "floors_count": "2",
                "wall_material": "brick",
                "heating": "gas",
            },
        },
        lang="ru",
        code="AD-H001",
        include_id=True,
    )
    assert "#дом" in house
    assert "🏡" in house

    land = build_post_html(
        {
            "deal_type": "sale",
            "property_type": "land",
            "owner_type": "owner",
            "district": "baikonur",
            "address": "массив Южный",
            "price": 12_000_000,
            "contact_phone": "+77773334455",
            "whatsapp": False,
            "details": {
                "land_area": 6,
                "land_purpose": "izhs",
                "land_act": "ready",
                "fenced": "yes",
                "bargain": "fixed",
                "encumbrance": "no",
            },
        },
        lang="ru",
        code=None,
        include_id=False,
    )
    assert "#участок" in land
    assert "соток" in land


def test_room_listing() -> None:
    text = build_post_html(
        {
            "deal_type": "rent",
            "property_type": "room",
            "owner_type": "owner",
            "district": "almaty",
            "address": "ул. Абая 12",
            "price": 120_000,
            "contact_phone": "+77771230000",
            "whatsapp": False,
            "details": {
                "room_area": 18,
                "floor": 3,
                "floors_total": 9,
                "apartment_rooms": "3",
                "roommates": 2,
                "audience": "women",
                "condition": "good",
                "furnished": "full",
            },
        },
        lang="ru",
        code=None,
        include_id=False,
    )
    assert "#комната" in text
    assert "🛏" in text


def test_rich_slideshow_html_uses_tg_slideshow() -> None:
    from bot.render.publish import build_rich_listing_message, to_rich_html

    rich = build_rich_listing_message(
        ["file_a", "file_b", "file_c"],
        "<b>Сдаётся квартира</b>\n📍 Адрес\n\n💰 250 000 ₸",
    )
    assert rich.html is not None
    assert "<tg-slideshow>" in rich.html
    assert 'tg://photo?id=p0' in rich.html
    assert 'tg://photo?id=p2' in rich.html
    assert "<b>Сдаётся квартира</b><br/>" in rich.html
    assert "📍 Адрес<br/>" in rich.html
    assert rich.media is not None
    assert len(rich.media) == 3
    assert rich.media[0].id == "p0"

    spaced = to_rich_html("line1\nline2\n\nline3")
    assert spaced == "line1<br/>line2<br/><br/>line3"