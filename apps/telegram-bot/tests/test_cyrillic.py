from __future__ import annotations

from bot.flows.validators import clean_description, clean_text
from bot.render.cyrillic import latin_to_cyrillic
from bot.render.post import build_post_html


def test_turan_address() -> None:
    assert latin_to_cyrillic("Turan 21") == "Туран 21"


def test_keeps_existing_cyrillic() -> None:
    assert latin_to_cyrillic("ул. Сауран 64") == "ул. Сауран 64"


def test_mixed_line() -> None:
    assert latin_to_cyrillic("Астана, Turan 21") == "Астана, Туран 21"


def test_digraphs() -> None:
    assert latin_to_cyrillic("Zharkent") == "Жаркент"
    assert latin_to_cyrillic("Shymkent").startswith("Ш")
    assert not any(ch.isascii() and ch.isalpha() for ch in latin_to_cyrillic("Shymkent"))


def test_clean_text_stores_cyrillic() -> None:
    ok, value, err = clean_text("Turan avenue 12", min_len=5, max_len=200)
    assert ok and err is None
    assert value == "Туран авенуе 12"
    assert "T" not in value


def test_clean_description_stores_cyrillic() -> None:
    ok, value, err = clean_description("Nice flat near Turan mall area")
    assert ok and err is None
    assert "Turan" not in value
    assert "Туран" in value


def test_post_forces_russian_labels_and_cyrillic_address() -> None:
    draft = {
        "deal_type": "rent",
        "property_type": "apartment",
        "owner_type": "owner",
        "city": "astana",
        "district": "saryarka",
        "address": "Turan 21",
        "complex": "Green Quarter",
        "price": 240_000,
        "deposit": 0,
        "description": "Bright flat on Turan",
        "contact_phone": "+77776747465",
        "whatsapp": True,
        "details": {
            "rooms": 4,
            "area_total": 78,
            "floor": 6,
            "floors_total": 17,
            "building_type": "brick",
            "year_built": 2022,
            "ceiling_height": 3.2,
            "condition": "cosmetic",
            "furnished": "full",
            "appliances": ["ac", "dishwasher", "tv", "washer"],
            "amenities": ["elevator", "internet", "playground", "security"],
            "min_term": "12",
            "utilities_included": "yes",
            "pets": "no",
            "children": "yes",
            "available_from": "immediate",
        },
    }
    # Even if caller asks for Kazakh, post body stays Russian Cyrillic.
    text = build_post_html(draft, lang="kk", code=None, include_id=False)
    assert "Туран 21" in text
    assert "Turan" not in text
    assert "Green" not in text
    assert "С мебелью" in text
    assert "Жиһазбен" not in text
    assert "детская площадка" in text
    assert "Ойын алаңы" not in text
    assert "Сдаётся" in text
