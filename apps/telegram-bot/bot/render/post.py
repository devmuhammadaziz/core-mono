from __future__ import annotations

import html
import re
from datetime import date
from typing import Any

from bot.flows.options import (
    AMENITY_APARTMENT_LABELS,
    APARTMENT_ROOM_LABELS,
    APPLIANCE_LABELS,
    AUDIENCE_LABELS,
    BARGAIN_LABELS,
    BATHROOM_LABELS,
    BUILDING_TYPE_LABELS,
    COMMERCIAL_AMENITY_LABELS,
    COMMERCIAL_TYPE_LABELS,
    COMMUNICATION_LABELS,
    CITY_LABELS,
    CONDITION_LABELS,
    DISTRICT_LABELS,
    DOCUMENT_LABELS,
    ENCUMBRANCE_LABELS,
    FURNISHED_LABELS,
    HEATING_LABELS,
    HOUSE_EXTRA_LABELS,
    HOUSE_FLOOR_LABELS,
    LAND_ACT_LABELS,
    LAND_COMMUNICATION_LABELS,
    LAND_PURPOSE_LABELS,
    MIN_TERM_LABELS,
    PETS_LABELS,
    PROPERTY_TYPE_LABELS,
    ROOM_AMENITY_LABELS,
    WALL_MATERIAL_LABELS,
    YES_NO_LABELS,
    label_key,
)
from bot.i18n import t
from bot.render.cyrillic import latin_to_cyrillic

_NBSP = "\u00a0"
_TAG_RE = re.compile(r"<[^>]+>")
_BLOCKQUOTE_RE = re.compile(
    r"(<blockquote expandable>)([\s\S]*?)(</blockquote>)",
)
_OPTIONAL_LINE_PREFIXES = (
    "🔌 ",
    "✅ ",
    "➕ ",
    "🔧 ",
    "🟢 ",
    "💬 ",
    "📏 ",
    "📄 ",
    "🔒 ",
    "🚿 ",
)


def format_price(amount: int | float, *, with_currency: bool = True) -> str:
    if isinstance(amount, float) and amount == int(amount):
        amount = int(amount)
    formatted = f"{amount:,}".replace(",", _NBSP)
    if with_currency:
        return f"{formatted}{_NBSP}₸"
    return formatted


def format_area(value: int | float) -> str:
    return f"{_format_decimal(value)}{_NBSP}м²"


def city_hashtag(city: str) -> str:
    names = {
        "astana": "Астана",
        "almaty": "Алматы",
        "shymkent": "Шымкент",
        "karaganda": "Караганда",
        "aktobe": "Актобе",
        "taraz": "Тараз",
        "pavlodar": "Павлодар",
        "oskemen": "УстьКаменогорск",
        "semey": "Семей",
        "atyrau": "Атырау",
        "kostanay": "Костанай",
        "kyzylorda": "Кызылорда",
        "petropavl": "Петропавловск",
        "aktau": "Актау",
        "turkistan": "Туркестан",
        "oral": "Уральск",
    }
    return names.get(city, city)


def district_hashtag(district: str) -> str:
    names = {
        "almaty": "АлматыРайон",
        "esil": "Есиль",
        "saryarka": "Сарыарка",
        "baikonur": "Байконур",
        "nura": "Нура",
        "koshi": "Косшы",
        "almaly": "Алмалы",
        "bostandyk": "Бостандык",
        "medeu": "Медеу",
        "auezov": "Ауэзов",
        "turksib": "Турксиб",
        "zhetysu": "Жетысу",
        "nauryzbai": "Наурызбай",
        "alatau": "Алатау",
        "abai": "Абай",
        "al_farabi": "АльФараби",
        "enbekshi": "Енбекши",
        "karatau": "Каратау",
        "kazybek_bi": "КазыбекБи",
        "oktyabr": "Октябрьский",
        "alihan": "Алихан",
        "center": "Центр",
        "north": "Север",
        "south": "Юг",
        "east": "Восток",
        "west": "Запад",
        "other": "ДругойРайон",
    }
    return names.get(district, district)


def rooms_title(rooms: Any, *, lang: str = "ru") -> str:
    if rooms in (0, "0", "studio"):
        return "студия"
    if rooms in ("5+", 5):
        return "5+"
    try:
        n = int(rooms)
        if lang == "kk":
            return f"{n}-бөлмелі"
        return f"{n}-комнатная"
    except (TypeError, ValueError):
        return str(rooms)


def visible_text_length(html_text: str) -> int:
    return len(_TAG_RE.sub("", html_text))


def build_post_html(
    draft: dict[str, Any],
    *,
    lang: str,
    code: str | None = None,
    include_id: bool = False,
) -> str:
    # Channel / public listing posts are always Russian Cyrillic, even if the
    # landlord used Kazakh in the bot UI (choice keys still resolve via i18n).
    _ = lang
    lang = "ru"

    deal_type = _str(draft.get("deal_type") or draft.get("dealType"))
    property_type = _str(draft.get("property_type") or draft.get("propertyType"))
    owner_type = _str(draft.get("owner_type") or draft.get("ownerType"))
    city = _str(draft.get("city") or "astana")
    district = _str(draft.get("district"))
    details = draft.get("details") or {}

    lines: list[str] = []
    lines.append(_hashtag_line(deal_type, property_type, owner_type, city, district, details))
    lines.append("")

    title = _title_line(deal_type, property_type, details, lang)
    if title:
        lines.append(title)
        lines.append("")

    lines.extend(_location_block(draft, lang))
    lines.extend(_property_block(draft, lang))
    lines.extend(_conditions_block(draft, lang))

    desc = draft.get("description")
    if desc and str(desc).strip():
        desc_text = latin_to_cyrillic(str(desc).strip())
        lines.append(
            f"<blockquote expandable>{html.escape(desc_text, quote=False)}</blockquote>",
        )
        lines.append("")

    lines.extend(_price_block(draft, lang))
    lines.extend(_contacts_block(draft, lang))

    # Listing codes (AD-XXXX) are kept server-side only — never shown in posts.
    _ = (include_id, code)

    while lines and lines[-1] == "":
        lines.pop()
    return "\n".join(lines)


def shorten_post_html(html_text: str, max_visible: int) -> str:
    if visible_text_length(html_text) <= max_visible:
        return html_text

    candidate = _shorten_blockquote(html_text, max_visible)
    if visible_text_length(candidate) <= max_visible:
        return candidate

    candidate = _drop_optional_lines(candidate, max_visible)
    if visible_text_length(candidate) <= max_visible:
        return candidate

    return _truncate_plain(candidate, max_visible)


def _shorten_blockquote(html_text: str, max_visible: int) -> str:
    match = _BLOCKQUOTE_RE.search(html_text)
    if not match:
        return html_text

    prefix = html_text[: match.start()]
    suffix = html_text[match.end() :]
    open_tag, inner, close_tag = match.group(1), match.group(2), match.group(3)

    plain = html.unescape(inner)
    trimmed = plain
    while trimmed and visible_text_length(
        prefix + open_tag + html.escape(trimmed + "…", quote=False) + close_tag + suffix,
    ) > max_visible:
        trimmed = trimmed[:-1]

    if not trimmed:
        return html_text

    new_inner = html.escape(trimmed + "…", quote=False)
    return prefix + open_tag + new_inner + close_tag + suffix


def _drop_optional_lines(html_text: str, max_visible: int) -> str:
    lines = html_text.split("\n")
    while visible_text_length("\n".join(lines)) > max_visible:
        removed = False
        for index in range(len(lines) - 1, -1, -1):
            stripped = lines[index].strip()
            if not stripped:
                continue
            if any(stripped.startswith(prefix) for prefix in _OPTIONAL_LINE_PREFIXES):
                lines.pop(index)
                if index < len(lines) and not lines[index].strip():
                    lines.pop(index)
                elif index > 0 and not lines[index - 1].strip():
                    lines.pop(index - 1)
                removed = True
                break
        if not removed:
            break
    return "\n".join(lines)


def _truncate_plain(html_text: str, max_visible: int) -> str:
    plain = _TAG_RE.sub("", html_text)
    if len(plain) <= max_visible:
        return html_text
    if max_visible < 1:
        return "…"
    return html.escape(plain[: max_visible - 1] + "…", quote=False)


def _hashtag_line(
    deal_type: str,
    property_type: str,
    owner_type: str,
    city: str,
    district: str,
    details: dict[str, Any],
) -> str:
    tags: list[str] = []
    if deal_type == "rent":
        tags.append("#аренда")
    elif deal_type == "sale":
        tags.append("#продажа")

    prop_tags = {
        "apartment": "#квартира",
        "house": "#дом",
        "room": "#комната",
        "commercial": "#коммерческая",
        "land": "#участок",
    }
    if property_type in prop_tags:
        tags.append(prop_tags[property_type])

    if city:
        tags.append(f"#{city_hashtag(city)}")
    if district:
        tags.append(f"#{district_hashtag(district)}")

    if property_type == "apartment":
        rooms = details.get("rooms")
        if rooms in (0, "0", "studio"):
            tags.append("#студия")
        elif rooms is not None:
            if rooms in ("5+", 5):
                tags.append("#5комнатная")
            else:
                try:
                    r = int(rooms)
                    tags.append(f"#{r}комнатная")
                except (TypeError, ValueError):
                    pass

    owner_tags = {
        "owner": "#собственник",
        "agent": "#агент",
        "developer": "#застройщик",
    }
    if owner_type in owner_tags:
        tags.append(owner_tags[owner_type])

    return " ".join(tags)


def _title_line(
    deal_type: str,
    property_type: str,
    details: dict[str, Any],
    lang: str,
) -> str:
    verb = "Сдаётся" if deal_type == "rent" else "Продаётся"
    emoji = "🏠"
    body = ""

    if property_type == "apartment":
        emoji = "🏠"
        rooms = details.get("rooms")
        if rooms in (0, "0", "studio"):
            body = "студия"
        elif rooms in ("5+", 5):
            body = "5+-комнатная квартира"
        elif rooms is not None:
            body = f"{rooms}-комнатная квартира"
        else:
            body = "квартира"
    elif property_type == "house":
        emoji = "🏡"
        body = "дом"
    elif property_type == "room":
        emoji = "🛏"
        body = "комната"
    elif property_type == "commercial":
        emoji = "🏢"
        ctype = details.get("commercial_type")
        if ctype:
            label = t(
                lang,
                COMMERCIAL_TYPE_LABELS.get(
                    str(ctype),
                    label_key("commercial_type", str(ctype)),
                ),
            )
            body = label.lower()
        else:
            body = "помещение"
    elif property_type == "land":
        emoji = "🌳"
        body = "участок"
    else:
        body = t(
            lang,
            PROPERTY_TYPE_LABELS.get(
                property_type,
                label_key("property_type", property_type),
            ),
        ).lower()

    return f"{emoji} <b>{html.escape(f'{verb} {body}', quote=False)}</b>"


def _location_block(draft: dict[str, Any], lang: str) -> list[str]:
    city = _str(draft.get("city") or "astana")
    district = _str(draft.get("district"))
    address = latin_to_cyrillic(_str(draft.get("address")))
    complex_name = latin_to_cyrillic(_str(draft.get("complex")))
    if not address:
        return []

    city_label = t(lang, CITY_LABELS.get(city, label_key("city", city))) if city else ""
    district_label = (
        t(lang, DISTRICT_LABELS.get(district, label_key("district", district)))
        if district
        else ""
    )
    parts: list[str] = []
    if city_label:
        parts.append(city_label)
    if district_label:
        parts.append(district_label)
    parts.append(address)
    if complex_name:
        parts.append(complex_name)
    line = ", ".join(parts)
    return [f"📍 {html.escape(line, quote=False)}", ""]


def _property_block(draft: dict[str, Any], lang: str) -> list[str]:
    property_type = _str(draft.get("property_type") or draft.get("propertyType"))
    deal_type = _str(draft.get("deal_type") or draft.get("dealType"))
    details = draft.get("details") or {}

    if property_type == "apartment":
        return _apartment_block(details, lang)
    if property_type == "house":
        return _house_block(details, deal_type, lang)
    if property_type == "room":
        return _room_block(details, lang)
    if property_type == "commercial":
        return _commercial_block(details, lang)
    if property_type == "land":
        return _land_block(details, lang)
    return []


def _apartment_block(details: dict[str, Any], lang: str) -> list[str]:
    lines: list[str] = []
    rooms = details.get("rooms")
    if rooms is not None:
        if rooms in (0, "0", "studio"):
            room_label = "Студия"
        elif rooms in ("5+", 5):
            room_label = "5+"
        else:
            room_label = str(rooms)
        lines.append(f"🚪 {html.escape(room_label, quote=False)} комн.")

    area = details.get("area_total")
    kitchen = details.get("kitchen_area")
    if area is not None:
        area_s = format_area(area) if isinstance(area, (int, float)) else _format_area_any(area)
        if kitchen is not None and kitchen != "":
            kitchen_s = format_area(kitchen) if isinstance(kitchen, (int, float)) else _format_area_any(kitchen)
            lines.append(f"📐 {area_s}, кухня {kitchen_s}")
        else:
            lines.append(f"📐 {area_s}")

    floor = details.get("floor")
    floors_total = details.get("floors_total")
    if floor is not None and floors_total is not None:
        lines.append(
            f"🏢 {html.escape(str(floor), quote=False)}/{html.escape(str(floors_total), quote=False)} этаж",
        )

    building_parts: list[str] = []
    bt = details.get("building_type")
    if bt:
        building_parts.append(
            t(lang, BUILDING_TYPE_LABELS.get(str(bt), label_key("building_type", str(bt)))).lower(),
        )
    year = details.get("year_built")
    if year:
        building_parts.append(f"{year} г.")
    ceiling = details.get("ceiling_height")
    if ceiling is not None and ceiling != "":
        building_parts.append(f"потолки {_format_decimal(ceiling)}{_NBSP}м")
    if building_parts:
        lines.append(f"🧱 {html.escape(', '.join(building_parts), quote=False)}")

    cond = details.get("condition")
    if cond:
        lines.append(
            f"🛠 {_html_label(t(lang, CONDITION_LABELS.get(str(cond), label_key('condition', str(cond)))))}",
        )

    furn = details.get("furnished")
    if furn:
        lines.append(
            f"🛋 {_html_label(t(lang, FURNISHED_LABELS.get(str(furn), label_key('furnished', str(furn)))))}",
        )

    app = details.get("appliances")
    if app:
        lines.append(f"🔌 {_label_list(app, APPLIANCE_LABELS, 'appliance', lang)}")

    amen = details.get("amenities")
    if amen:
        lines.append(
            f"✅ {_label_list(amen, AMENITY_APARTMENT_LABELS, 'amenity_apt', lang)}",
        )

    if lines:
        lines.append("")
    return lines


def _house_block(details: dict[str, Any], deal_type: str, lang: str) -> list[str]:
    lines: list[str] = []
    rc = details.get("rooms_count")
    if rc is not None:
        lines.append(f"🚪 {html.escape(str(rc), quote=False)} комн.")

    ha = details.get("house_area")
    if ha is not None:
        lines.append(f"📐 дом {format_area(ha) if isinstance(ha, (int, float)) else _format_area_any(ha)}")

    la = details.get("land_area")
    if la is not None:
        lines.append(f"🌳 {_format_decimal(la)} соток")

    fc = details.get("floors_count")
    if fc:
        lines.append(
            f"🏢 {_html_label(t(lang, HOUSE_FLOOR_LABELS.get(str(fc), label_key('house_floors', str(fc)))))} этаж.",
        )

    wm = details.get("wall_material")
    if wm:
        lines.append(
            f"🧱 {_html_label(t(lang, WALL_MATERIAL_LABELS.get(str(wm), label_key('wall_material', str(wm)))))}",
        )

    heat = details.get("heating")
    if heat:
        lines.append(
            f"🔥 {_html_label(t(lang, HEATING_LABELS.get(str(heat), label_key('heating', str(heat)))))}",
        )

    bath = details.get("bathrooms")
    if bath:
        lines.append(
            f"🚿 {_html_label(t(lang, BATHROOM_LABELS.get(str(bath), label_key('bathrooms', str(bath)))))}",
        )

    comm = details.get("communications")
    if comm:
        lines.append(f"🔧 {_label_list(comm, COMMUNICATION_LABELS, 'communication', lang)}")

    extras = details.get("extras")
    if extras:
        lines.append(f"➕ {_label_list(extras, HOUSE_EXTRA_LABELS, 'house_extra', lang)}")

    cond = details.get("condition")
    if cond:
        lines.append(
            f"🛠 {_html_label(t(lang, CONDITION_LABELS.get(str(cond), label_key('condition', str(cond)))))}",
        )

    if deal_type == "rent":
        furn = details.get("furnished")
        if furn:
            lines.append(
                f"🛋 {_html_label(t(lang, FURNISHED_LABELS.get(str(furn), label_key('furnished', str(furn)))))}",
            )

    if lines:
        lines.append("")
    return lines


def _room_block(details: dict[str, Any], lang: str) -> list[str]:
    lines: list[str] = []
    ra = details.get("room_area")
    if ra is not None:
        lines.append(
            f"📐 {format_area(ra) if isinstance(ra, (int, float)) else _format_area_any(ra)}",
        )

    floor = details.get("floor")
    floors_total = details.get("floors_total")
    if floor is not None and floors_total is not None:
        lines.append(
            f"🏢 {html.escape(str(floor), quote=False)}/{html.escape(str(floors_total), quote=False)} этаж",
        )

    apt_rooms = details.get("apartment_rooms")
    roommates = details.get("roommates")
    if apt_rooms is not None or roommates is not None:
        apt_s = (
            t(
                lang,
                APARTMENT_ROOM_LABELS.get(
                    str(apt_rooms),
                    label_key("apartment_rooms", str(apt_rooms)),
                ),
            )
            if apt_rooms is not None
            else "—"
        )
        rm_s = str(roommates) if roommates is not None else "—"
        lines.append(
            f"🏠 квартира на {html.escape(apt_s, quote=False)} комн., соседей: {html.escape(rm_s, quote=False)}",
        )

    aud = details.get("audience")
    if aud:
        lines.append(
            f"👥 {_html_label(t(lang, AUDIENCE_LABELS.get(str(aud), label_key('audience', str(aud)))))}",
        )

    cond = details.get("condition")
    if cond:
        lines.append(
            f"🛠 {_html_label(t(lang, CONDITION_LABELS.get(str(cond), label_key('condition', str(cond)))))}",
        )

    furn = details.get("furnished")
    if furn:
        lines.append(
            f"🛋 {_html_label(t(lang, FURNISHED_LABELS.get(str(furn), label_key('furnished', str(furn)))))}",
        )

    amen = details.get("amenities")
    if amen:
        lines.append(f"✅ {_label_list(amen, ROOM_AMENITY_LABELS, 'room_amenity', lang)}")

    if lines:
        lines.append("")
    return lines


def _commercial_block(details: dict[str, Any], lang: str) -> list[str]:
    lines: list[str] = []
    area = details.get("area_total")
    if area is not None:
        lines.append(f"📐 {format_area(area) if isinstance(area, (int, float)) else _format_area_any(area)}")

    floor = details.get("floor")
    floors_total = details.get("floors_total")
    if floor is not None:
        floor_s = "цоколь/подвал" if str(floor) == "0" else str(floor)
        if floors_total is not None:
            lines.append(
                f"🏢 {html.escape(floor_s, quote=False)}/{html.escape(str(floors_total), quote=False)} этаж",
            )
        else:
            lines.append(f"🏢 {html.escape(floor_s, quote=False)} этаж")

    se = details.get("separate_entrance")
    if se is not None:
        lines.append(f"🚪 отдельный вход: {_html_label(_yes_no(str(se), lang))}")

    ceiling = details.get("ceiling_height")
    if ceiling is not None and ceiling != "":
        lines.append(f"📏 потолки {_format_decimal(ceiling)}{_NBSP}м")

    cond = details.get("condition")
    if cond:
        lines.append(
            f"🛠 {_html_label(t(lang, CONDITION_LABELS.get(str(cond), label_key('condition', str(cond)))))}",
        )

    amen = details.get("amenities")
    if amen:
        lines.append(
            f"✅ {_label_list(amen, COMMERCIAL_AMENITY_LABELS, 'commercial_amenity', lang)}",
        )

    if lines:
        lines.append("")
    return lines


def _land_block(details: dict[str, Any], lang: str) -> list[str]:
    lines: list[str] = []
    la = details.get("land_area")
    if la is not None:
        lines.append(f"🌳 {_format_decimal(la)} соток")

    lp = details.get("land_purpose")
    if lp:
        lines.append(
            f"📋 {_html_label(t(lang, LAND_PURPOSE_LABELS.get(str(lp), label_key('land_purpose', str(lp)))))}",
        )

    comm = details.get("communications")
    if comm:
        lines.append(
            f"🔧 {_label_list(comm, LAND_COMMUNICATION_LABELS, 'land_communication', lang)}",
        )

    act = details.get("land_act")
    if act:
        lines.append(
            f"📄 {_html_label(t(lang, LAND_ACT_LABELS.get(str(act), label_key('land_act', str(act)))))}",
        )

    fenced = details.get("fenced")
    if fenced is not None:
        lines.append(f"🔒 ограждение: {_html_label(_yes_no(str(fenced), lang))}")

    if lines:
        lines.append("")
    return lines


def _conditions_block(draft: dict[str, Any], lang: str) -> list[str]:
    deal_type = _str(draft.get("deal_type") or draft.get("dealType"))
    property_type = _str(draft.get("property_type") or draft.get("propertyType"))
    details = draft.get("details") or {}
    bullets: list[str] = []

    if deal_type == "rent":
        deposit = draft.get("deposit")
        if deposit is not None:
            if deposit == 0:
                bullets.append("залог: без залога")
            else:
                bullets.append(f"залог: {format_price(int(deposit))}")

        mt = details.get("min_term")
        if mt:
            bullets.append(
                f"срок от {t(lang, MIN_TERM_LABELS.get(str(mt), label_key('min_term', str(mt))))}",
            )

        ui = details.get("utilities_included")
        if ui is not None:
            if str(ui) == "yes":
                bullets.append("коммуналка включена")
            else:
                bullets.append("коммуналка не включена")

        pets = details.get("pets")
        children = details.get("children")
        if property_type in ("apartment", "house", "room"):
            if pets:
                pets_label = t(lang, PETS_LABELS.get(str(pets), label_key("pets", str(pets)))).lower()
                bullets.append(f"животные: {pets_label}")
            if children is not None and property_type != "room":
                bullets.append(f"дети: {_yes_no_allow(str(children), lang)}")

        avail = details.get("available_from")
        if avail:
            if str(avail) == "immediate":
                bullets.append("заселение: сразу")
            else:
                try:
                    d = date.fromisoformat(str(avail))
                    bullets.append(f"заселение: с {d.strftime('%d.%m.%Y')}")
                except ValueError:
                    bullets.append(f"заселение: {avail}")

    elif deal_type == "sale":
        bargain = details.get("bargain")
        if bargain:
            bullets.append(
                t(lang, BARGAIN_LABELS.get(str(bargain), label_key("bargain", str(bargain)))).lower(),
            )

        if property_type != "land":
            docs = details.get("documents")
            if docs:
                bullets.append(
                    f"документы: {t(lang, DOCUMENT_LABELS.get(str(docs), label_key('documents', str(docs)))).lower()}",
                )

        enc = details.get("encumbrance")
        if enc is not None:
            enc_label = t(
                lang,
                ENCUMBRANCE_LABELS.get(str(enc), label_key("encumbrance", str(enc))),
            ).lower()
            bullets.append(f"залог банка: {enc_label}")

        if property_type in ("apartment", "house"):
            mort = details.get("mortgage")
            if mort:
                bullets.append(
                    "ипотека: подходит" if str(mort) == "yes" else "ипотека: не подходит",
                )

    if not bullets:
        return []

    lines = ["📝 " + " · ".join(html.escape(b, quote=False) for b in bullets), ""]
    return lines


def _price_block(draft: dict[str, Any], lang: str) -> list[str]:
    del lang
    deal_type = _str(draft.get("deal_type") or draft.get("dealType"))
    property_type = _str(draft.get("property_type") or draft.get("propertyType"))
    price = draft.get("price")
    if price is None:
        return []

    price_int = int(price)
    lines: list[str] = []
    if deal_type == "rent":
        lines.append(f"💰 <b>{format_price(price_int)} / месяц</b>")
    else:
        lines.append(f"💰 <b>{format_price(price_int)}</b>")
        area = _sale_area(draft)
        if area and area > 0 and property_type != "land":
            per_sqm = int(round(price_int / area))
            lines.append(f"≈ {format_price(per_sqm)} за м²")
    lines.append("")
    return lines


def _sale_area(draft: dict[str, Any]) -> float | None:
    details = draft.get("details") or {}
    pt = _str(draft.get("property_type") or draft.get("propertyType"))
    if pt in ("apartment", "commercial"):
        return _float_or_none(details.get("area_total"))
    if pt == "house":
        return _float_or_none(details.get("house_area"))
    if pt == "room":
        return _float_or_none(details.get("room_area"))
    return None


def _contacts_block(draft: dict[str, Any], lang: str) -> list[str]:
    del lang
    lines: list[str] = []
    phone = draft.get("contact_phone") or draft.get("contactPhone")
    if phone:
        lines.append(f"📞 {html.escape(_format_phone_display(str(phone)), quote=False)}")

    show_username = draft.get("show_username", draft.get("showUsername"))
    username = draft.get("telegram_username") or draft.get("telegramUsername")
    if show_username and username:
        uname = str(username).lstrip("@")
        lines.append(f"💬 Telegram: @{html.escape(uname, quote=False)}")

    wa = draft.get("whatsapp")
    if wa and phone:
        digits = re.sub(r"\D", "", str(phone))
        lines.append(f"🟢 WhatsApp: https://wa.me/{html.escape(digits, quote=False)}")

    return lines


def _label_list(
    values: Any,
    label_map: dict[str, str],
    kind: str,
    lang: str,
) -> str:
    if not values:
        return ""
    if isinstance(values, str):
        values = [values]
    parts: list[str] = []
    for item in values:
        key = label_map.get(str(item), label_key(kind, str(item)))
        parts.append(t(lang, key).lower())
    return html.escape(", ".join(parts), quote=False)


def _format_area_any(value: Any) -> str:
    return f"{_format_decimal(value)}{_NBSP}м²"


def _format_decimal(value: Any) -> str:
    if value is None:
        return ""
    if isinstance(value, (int, float)):
        if isinstance(value, float) and value == int(value):
            return str(int(value))
        return str(value).replace(".", ",")
    return str(value).replace(".", ",")


def _format_phone_display(phone: str) -> str:
    digits = re.sub(r"\D", "", phone)
    if len(digits) == 11 and digits.startswith("7"):
        return f"+7 {digits[1:4]} {digits[4:7]} {digits[7:9]} {digits[9:11]}"
    return phone


def _yes_no(value: str, lang: str) -> str:
    if value == "yes":
        return t(lang, YES_NO_LABELS["yes"])
    if value == "no":
        return t(lang, YES_NO_LABELS["no"])
    return value


def _yes_no_allow(value: str, lang: str) -> str:
    del lang
    if value == "yes":
        return "можно"
    if value == "no":
        return "нельзя"
    return value


def _html_label(text: str) -> str:
    return html.escape(text, quote=False)


def _str(value: Any) -> str:
    return "" if value is None else str(value)


def _float_or_none(value: Any) -> float | None:
    if value is None:
        return None
    try:
        return float(value)
    except (TypeError, ValueError):
        return None