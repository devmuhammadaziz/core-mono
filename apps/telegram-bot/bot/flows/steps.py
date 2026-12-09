from __future__ import annotations

from collections.abc import Callable, Sequence
from dataclasses import dataclass, field
from datetime import date
from typing import Any, Literal

import bot.flows.options as options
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
    CONDITION_LABELS,
    CITY_LABELS,
    DEAL_TYPE_LABELS,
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
    MORTGAGE_LABELS,
    OWNER_TYPE_LABELS,
    PETS_LABELS,
    PROPERTY_TYPE_LABELS,
    ROOMS_LABELS,
    ROOM_AMENITY_LABELS,
    WALL_MATERIAL_LABELS,
    YES_NO_LABELS,
    label_key,
)
from bot.flows.validators import (
    ValidationResult,
    clean_description,
    clean_text,
    normalize_kz_phone,
    parse_date,
    parse_int,
    parse_number,
    validate_floor_le_total,
    validate_kitchen_lt_total,
)

InputType = Literal[
    "choice",
    "multi",
    "number",
    "integer",
    "text",
    "photos",
    "phone",
    "date",
    "confirm_warn",
]

ChoicesFn = Callable[[dict[str, Any]], list[tuple[str, str]]]
ExtraButton = tuple[str, str, Any]
ExtraButtonsFn = Callable[[dict[str, Any]], list[ExtraButton]]


def _deal(draft: dict[str, Any], deal: str) -> bool:
    return draft.get("deal_type") == deal


def _prop(draft: dict[str, Any], prop: str) -> bool:
    return draft.get("property_type") == prop


def _rent(draft: dict[str, Any]) -> bool:
    return draft.get("deal_type") == "rent"


def _sale(draft: dict[str, Any]) -> bool:
    return draft.get("deal_type") == "sale"


def _need_contact_phone_input(draft: dict[str, Any]) -> bool:
    return draft.get("_contact_phone_mode") == "other_phone"


def _has_username(draft: dict[str, Any]) -> bool:
    return bool(draft.get("telegram_username") or draft.get("_telegram_username"))


def _opts(items: Sequence[str], labels: dict[str, str]) -> list[tuple[str, str]]:
    return [(v, labels[v]) for v in items]


def _deal_types(draft: dict[str, Any]) -> list[tuple[str, str]]:
    return _opts(options.DEAL_TYPES, DEAL_TYPE_LABELS)


def _cities(draft: dict[str, Any]) -> list[tuple[str, str]]:
    del draft
    return _opts(options.CITIES, CITY_LABELS)


def _districts(draft: dict[str, Any]) -> list[tuple[str, str]]:
    city = draft.get("city")
    return _opts(options.districts_for_city(str(city) if city else None), DISTRICT_LABELS)


def _property_types(draft: dict[str, Any]) -> list[tuple[str, str]]:
    deal = draft.get("deal_type")
    types = options.PROPERTY_TYPES_BY_DEAL.get(deal or "", options.PROPERTY_TYPES)
    return [(v, PROPERTY_TYPE_LABELS[v]) for v in types]


def _owner_types(draft: dict[str, Any]) -> list[tuple[str, str]]:
    deal = draft.get("deal_type")
    types = options.OWNER_TYPES_BY_DEAL.get(deal or "", options.OWNER_TYPES)
    return [(v, OWNER_TYPE_LABELS[v]) for v in types]


def _contact_phone_choices(draft: dict[str, Any]) -> list[tuple[str, str]]:
    items: list[tuple[str, str]] = []
    phone = draft.get("_user_phone")
    if phone:
        items.append(("my_phone", "choice.contact_phone.my_phone"))
    items.append(("other_phone", "choice.contact_phone.other_phone"))
    return items


def _floor_extras(_draft: dict[str, Any]) -> list[ExtraButton]:
    if _draft.get("property_type") == "commercial":
        return [("basement", "choice.floor.basement", 0)]
    return []


def _deposit_extras(_draft: dict[str, Any]) -> list[ExtraButton]:
    return [("none", "choice.deposit.none", 0)]


def _available_extras(_draft: dict[str, Any]) -> list[ExtraButton]:
    return [("immediate", "choice.available_from.immediate", "immediate")]


def _normalize_rooms_choice(value: str) -> int:
    mapping = {"studio": 0, "1": 1, "2": 2, "3": 3, "4": 4, "5+": 5}
    return mapping.get(value, int(value)) if value.isdigit() else mapping[value]


def _val_address(text: str, draft: dict[str, Any]) -> ValidationResult:
    return clean_text(text, min_len=5, max_len=200)


def _val_complex(text: str, draft: dict[str, Any]) -> ValidationResult:
    return clean_text(text, min_len=2, max_len=120)


def _val_area_total(text: str, draft: dict[str, Any]) -> ValidationResult:
    return parse_number(text, allow_float=True, min_value=5, max_value=50_000, max_decimals=1)


def _val_kitchen(text: str, draft: dict[str, Any]) -> ValidationResult:
    ok, value, err = parse_number(text, allow_float=True, min_value=1, max_value=500, max_decimals=1)
    if not ok:
        return ok, value, err
    total = get_draft_value(draft, "details.area_total")
    if total is not None:
        ok2, _, err2 = validate_kitchen_lt_total(float(value), float(total))
        if not ok2:
            return False, None, err2
    return True, value, None


def _val_floor(text: str, draft: dict[str, Any]) -> ValidationResult:
    return parse_int(text, min_value=0, max_value=60)


def _val_floors_total(text: str, draft: dict[str, Any]) -> ValidationResult:
    ok, value, err = parse_int(text, min_value=1, max_value=60)
    if not ok:
        return ok, value, err
    floor = get_draft_value(draft, "details.floor")
    if floor is not None:
        ok2, _, err2 = validate_floor_le_total(int(floor), int(value))
        if not ok2:
            return False, None, err2
    return True, value, None


def _val_year(text: str, draft: dict[str, Any]) -> ValidationResult:
    year = date.today().year
    return parse_int(text, min_value=1900, max_value=year + 2)


def _val_ceiling(text: str, draft: dict[str, Any]) -> ValidationResult:
    return parse_number(text, allow_float=True, min_value=2.0, max_value=6.0, max_decimals=2)


def _val_house_area(text: str, draft: dict[str, Any]) -> ValidationResult:
    return parse_number(text, allow_float=True, min_value=10, max_value=50_000, max_decimals=1)


def _val_land_area_house(text: str, draft: dict[str, Any]) -> ValidationResult:
    return parse_number(text, allow_float=True, min_value=0.01, max_value=1_000_000, max_decimals=2)


def _val_land_area_plot(text: str, draft: dict[str, Any]) -> ValidationResult:
    return parse_number(text, allow_float=True, min_value=0.01, max_value=10_000, max_decimals=2)


def _val_room_area(text: str, draft: dict[str, Any]) -> ValidationResult:
    return parse_number(text, allow_float=True, min_value=3, max_value=500, max_decimals=1)


def _val_rooms_count(text: str, draft: dict[str, Any]) -> ValidationResult:
    return parse_int(text, min_value=1, max_value=30)


def _val_roommates(text: str, draft: dict[str, Any]) -> ValidationResult:
    return parse_int(text, min_value=0, max_value=20)


def _val_price_rent(text: str, draft: dict[str, Any]) -> ValidationResult:
    return parse_int(text, min_value=1, max_value=500_000_000)


def _val_price_sale(text: str, draft: dict[str, Any]) -> ValidationResult:
    return parse_int(text, min_value=1, max_value=10_000_000_000)


def _val_deposit(text: str, draft: dict[str, Any]) -> ValidationResult:
    return parse_int(text, min_value=0, max_value=500_000_000)


def _val_description(text: str, draft: dict[str, Any]) -> ValidationResult:
    return clean_description(text)


def _val_phone(text: str, draft: dict[str, Any]) -> ValidationResult:
    return normalize_kz_phone(text, accept_telegram_e164=True)


def _val_date_available(text: str, draft: dict[str, Any]) -> ValidationResult:
    return parse_date(text)


@dataclass(frozen=True)
class Step:
    key: str
    applies_to: Callable[[dict[str, Any]], bool]
    prompt_key: str | Callable[[dict[str, Any]], str]
    input_type: InputType
    store_path: str
    edit_label_key: str
    choices: ChoicesFn | Sequence[tuple[str, str]] | None = None
    choice_kind: str = ""
    validator: Callable[[str, dict[str, Any]], ValidationResult] | None = None
    skippable: bool = False
    extra_buttons: ExtraButtonsFn | Sequence[ExtraButton] = field(default_factory=tuple)
    choice_columns: int = 2
    normalize_choice: Callable[[str], Any] | None = None


def get_draft_value(draft: dict[str, Any], path: str, default: Any = None) -> Any:
    parts = path.split(".")
    cur: Any = draft
    for part in parts:
        if not isinstance(cur, dict):
            return default
        if part not in cur:
            return default
        cur = cur[part]
    return cur


def set_draft_value(draft: dict[str, Any], path: str, value: Any) -> None:
    parts = path.split(".")
    cur: dict[str, Any] = draft
    for part in parts[:-1]:
        nxt = cur.get(part)
        if not isinstance(nxt, dict):
            nxt = {}
            cur[part] = nxt
        cur = nxt
    cur[parts[-1]] = value


def _prompt_price(draft: dict[str, Any]) -> str:
    return "prompt.price_rent" if draft.get("deal_type") == "rent" else "prompt.price_sale"


def _sale_area_sqm(draft: dict[str, Any]) -> float | None:
    prop = draft.get("property_type")
    if prop == "apartment":
        return get_draft_value(draft, "details.area_total")
    if prop == "house":
        return get_draft_value(draft, "details.house_area")
    if prop == "commercial":
        return get_draft_value(draft, "details.area_total")
    if prop == "land":
        sotkas = get_draft_value(draft, "details.land_area")
        if sotkas is None:
            return None
        return float(sotkas) * 100.0
    return None


def price_warning_key(draft: dict[str, Any], price: int) -> str | None:
    if draft.get("deal_type") == "rent":
        prop = draft.get("property_type")
        if prop not in ("apartment", "room"):
            return None
        if price < 80_000:
            return "price_warning.rent_low"
        if price > 1_500_000:
            return "price_warning.rent_high"
        return None
    area = _sale_area_sqm(draft)
    if not area or area <= 0:
        return None
    sqm = price / area
    if sqm < 200_000:
        return "price_warning.sale_sqm_low"
    if sqm > 2_800_000:
        return "price_warning.sale_sqm_high"
    return None


def resolve_prompt_key(step: Step, draft: dict[str, Any]) -> str:
    if callable(step.prompt_key):
        return step.prompt_key(draft)
    return step.prompt_key


def resolve_choices(step: Step, draft: dict[str, Any]) -> list[tuple[str, str]]:
    if step.choices is None:
        return []
    if callable(step.choices):
        return step.choices(draft)
    return list(step.choices)


def resolve_extra_buttons(step: Step, draft: dict[str, Any]) -> list[ExtraButton]:
    if callable(step.extra_buttons):
        return step.extra_buttons(draft)
    return list(step.extra_buttons)


def format_step_value(lang: str, step: Step, value: Any) -> str:
    if value is None:
        return "—"
    if step.input_type == "multi" and isinstance(value, list):
        parts: list[str] = []
        for item in value:
            if step.choice_kind:
                parts.append(_t_choice(lang, step.choice_kind, str(item)))
            else:
                parts.append(str(item))
        return ", ".join(parts) if parts else "—"
    if isinstance(value, bool):
        return _t_choice(lang, "yes_no", "yes" if value else "no")
    if step.choice_kind and isinstance(value, (str, int)):
        key = str(value)
        if step.key == "rooms" and isinstance(value, int):
            inv = {0: "studio", 1: "1", 2: "2", 3: "3", 4: "4", 5: "5+"}
            key = inv.get(value, key)
        if step.choice_kind == "yes_no":
            return _t_choice(lang, "yes_no", str(value))
        try:
            return _t_choice(lang, step.choice_kind, key)
        except KeyError:
            return str(value)
    if isinstance(value, (int, float)) and step.input_type in {"number", "integer"}:
        if isinstance(value, float) and value == int(value):
            value = int(value)
        formatted = f"{value:,}".replace(",", "\u00a0")
        return formatted
    if isinstance(value, str) and step.input_type == "date":
        if value == "immediate":
            return _t_choice(lang, "available_from", "immediate")
        return value
    return str(value)


def _t_choice(lang: str, kind: str, value: str) -> str:
    from bot.i18n import t

    return t(lang, label_key(kind, value))


def _always(_: dict[str, Any]) -> bool:
    return True


def _has_deal_and_property(draft: dict[str, Any]) -> bool:
    return bool(draft.get("deal_type")) and bool(draft.get("property_type"))


STEPS: tuple[Step, ...] = (
    Step(
        key="deal_type",
        applies_to=_always,
        prompt_key="prompt.deal_type",
        input_type="choice",
        store_path="deal_type",
        edit_label_key="edit_field.deal_type",
        choices=_deal_types,
        choice_kind="deal_type",
        choice_columns=2,
    ),
    Step(
        key="property_type",
        applies_to=_always,
        prompt_key="prompt.property_type",
        input_type="choice",
        store_path="property_type",
        edit_label_key="edit_field.property_type",
        choices=_property_types,
        choice_kind="property_type",
        choice_columns=2,
    ),
    Step(
        key="owner_type",
        applies_to=_always,
        prompt_key="prompt.owner_type",
        input_type="choice",
        store_path="owner_type",
        edit_label_key="edit_field.owner_type",
        choices=_owner_types,
        choice_kind="owner_type",
        choice_columns=2,
    ),
    Step(
        key="city",
        applies_to=_always,
        prompt_key="prompt.city",
        input_type="choice",
        store_path="city",
        edit_label_key="edit_field.city",
        choices=_cities,
        choice_kind="city",
        choice_columns=2,
    ),
    Step(
        key="district",
        applies_to=_always,
        prompt_key="prompt.district",
        input_type="choice",
        store_path="district",
        edit_label_key="edit_field.district",
        choices=_districts,
        choice_kind="district",
        choice_columns=2,
    ),
    Step(
        key="address",
        applies_to=_always,
        prompt_key="prompt.address",
        input_type="text",
        store_path="address",
        edit_label_key="edit_field.address",
        validator=_val_address,
    ),
    Step(
        key="complex",
        applies_to=_always,
        prompt_key="prompt.complex",
        input_type="text",
        store_path="complex",
        edit_label_key="edit_field.complex",
        validator=_val_complex,
        skippable=True,
    ),
    Step(
        key="photos",
        applies_to=_always,
        prompt_key="prompt.photos",
        input_type="photos",
        store_path="photos",
        edit_label_key="edit_field.photos",
    ),
    Step(
        key="rooms",
        applies_to=lambda d: _prop(d, "apartment"),
        prompt_key="prompt.rooms",
        input_type="choice",
        store_path="details.rooms",
        edit_label_key="edit_field.rooms",
        choices=_opts(options.ROOMS_CHOICES, ROOMS_LABELS),
        choice_kind="rooms",
        choice_columns=3,
        normalize_choice=_normalize_rooms_choice,
    ),
    Step(
        key="area_total",
        applies_to=lambda d: _prop(d, "apartment") or _prop(d, "commercial"),
        prompt_key="prompt.area_total",
        input_type="number",
        store_path="details.area_total",
        edit_label_key="edit_field.area_total",
        validator=_val_area_total,
    ),
    Step(
        key="kitchen_area",
        applies_to=lambda d: _prop(d, "apartment"),
        prompt_key="prompt.kitchen_area",
        input_type="number",
        store_path="details.kitchen_area",
        edit_label_key="edit_field.kitchen_area",
        validator=_val_kitchen,
        skippable=True,
    ),
    Step(
        key="floor",
        applies_to=lambda d: _prop(d, "apartment") or _prop(d, "room") or _prop(d, "commercial"),
        prompt_key="prompt.floor",
        input_type="integer",
        store_path="details.floor",
        edit_label_key="edit_field.floor",
        validator=_val_floor,
        extra_buttons=_floor_extras,
    ),
    Step(
        key="floors_total",
        applies_to=lambda d: _prop(d, "apartment") or _prop(d, "room"),
        prompt_key="prompt.floors_total",
        input_type="integer",
        store_path="details.floors_total",
        edit_label_key="edit_field.floors_total",
        validator=_val_floors_total,
    ),
    Step(
        key="building_type",
        applies_to=lambda d: _prop(d, "apartment"),
        prompt_key="prompt.building_type",
        input_type="choice",
        store_path="details.building_type",
        edit_label_key="edit_field.building_type",
        choices=_opts(options.BUILDING_TYPES, BUILDING_TYPE_LABELS),
        choice_kind="building_type",
    ),
    Step(
        key="year_built",
        applies_to=lambda d: _prop(d, "apartment") or _prop(d, "house"),
        prompt_key="prompt.year_built",
        input_type="integer",
        store_path="details.year_built",
        edit_label_key="edit_field.year_built",
        validator=_val_year,
        skippable=True,
    ),
    Step(
        key="ceiling_height",
        applies_to=lambda d: _prop(d, "apartment") or _prop(d, "commercial"),
        prompt_key="prompt.ceiling_height",
        input_type="number",
        store_path="details.ceiling_height",
        edit_label_key="edit_field.ceiling_height",
        validator=_val_ceiling,
        skippable=True,
    ),
    Step(
        key="condition",
        applies_to=lambda d: _prop(d, "apartment")
        or _prop(d, "house")
        or _prop(d, "room")
        or _prop(d, "commercial"),
        prompt_key="prompt.condition",
        input_type="choice",
        store_path="details.condition",
        edit_label_key="edit_field.condition",
        choices=_opts(options.CONDITIONS, CONDITION_LABELS),
        choice_kind="condition",
    ),
    Step(
        key="furnished",
        applies_to=lambda d: (
            _prop(d, "apartment")
            or _prop(d, "room")
            or (_prop(d, "house") and _rent(d))
        ),
        prompt_key="prompt.furnished",
        input_type="choice",
        store_path="details.furnished",
        edit_label_key="edit_field.furnished",
        choices=_opts(options.FURNISHED, FURNISHED_LABELS),
        choice_kind="furnished",
    ),
    Step(
        key="appliances",
        applies_to=lambda d: _prop(d, "apartment"),
        prompt_key="prompt.appliances",
        input_type="multi",
        store_path="details.appliances",
        edit_label_key="edit_field.appliances",
        choices=_opts(options.APPLIANCES, APPLIANCE_LABELS),
        choice_kind="appliance",
        skippable=True,
    ),
    Step(
        key="amenities",
        applies_to=lambda d: _prop(d, "apartment"),
        prompt_key="prompt.amenities",
        input_type="multi",
        store_path="details.amenities",
        edit_label_key="edit_field.amenities",
        choices=_opts(options.AMENITIES_APARTMENT, AMENITY_APARTMENT_LABELS),
        choice_kind="amenity_apt",
        skippable=True,
    ),
    Step(
        key="rooms_count",
        applies_to=lambda d: _prop(d, "house"),
        prompt_key="prompt.rooms_count",
        input_type="integer",
        store_path="details.rooms_count",
        edit_label_key="edit_field.rooms_count",
        validator=_val_rooms_count,
    ),
    Step(
        key="house_area",
        applies_to=lambda d: _prop(d, "house"),
        prompt_key="prompt.house_area",
        input_type="number",
        store_path="details.house_area",
        edit_label_key="edit_field.house_area",
        validator=_val_house_area,
    ),
    Step(
        key="land_area",
        applies_to=lambda d: _prop(d, "house") or _prop(d, "land"),
        prompt_key="prompt.land_area",
        input_type="number",
        store_path="details.land_area",
        edit_label_key="edit_field.land_area",
        validator=lambda text, d: (
            _val_land_area_plot(text, d) if _prop(d, "land") else _val_land_area_house(text, d)
        ),
    ),
    Step(
        key="floors_count",
        applies_to=lambda d: _prop(d, "house"),
        prompt_key="prompt.floors_count",
        input_type="choice",
        store_path="details.floors_count",
        edit_label_key="edit_field.floors_count",
        choices=_opts(options.HOUSE_FLOORS, HOUSE_FLOOR_LABELS),
        choice_kind="house_floors",
    ),
    Step(
        key="wall_material",
        applies_to=lambda d: _prop(d, "house"),
        prompt_key="prompt.wall_material",
        input_type="choice",
        store_path="details.wall_material",
        edit_label_key="edit_field.wall_material",
        choices=_opts(options.WALL_MATERIALS, WALL_MATERIAL_LABELS),
        choice_kind="wall_material",
    ),
    Step(
        key="bathrooms",
        applies_to=lambda d: _prop(d, "house"),
        prompt_key="prompt.bathrooms",
        input_type="choice",
        store_path="details.bathrooms",
        edit_label_key="edit_field.bathrooms",
        choices=_opts(options.BATHROOMS, BATHROOM_LABELS),
        choice_kind="bathrooms",
    ),
    Step(
        key="heating",
        applies_to=lambda d: _prop(d, "house"),
        prompt_key="prompt.heating",
        input_type="choice",
        store_path="details.heating",
        edit_label_key="edit_field.heating",
        choices=_opts(options.HEATING, HEATING_LABELS),
        choice_kind="heating",
    ),
    Step(
        key="communications",
        applies_to=lambda d: _prop(d, "house"),
        prompt_key="prompt.communications",
        input_type="multi",
        store_path="details.communications",
        edit_label_key="edit_field.communications",
        choices=_opts(options.COMMUNICATIONS, COMMUNICATION_LABELS),
        choice_kind="communication",
    ),
    Step(
        key="extras",
        applies_to=lambda d: _prop(d, "house"),
        prompt_key="prompt.extras",
        input_type="multi",
        store_path="details.extras",
        edit_label_key="edit_field.extras",
        choices=_opts(options.HOUSE_EXTRAS, HOUSE_EXTRA_LABELS),
        choice_kind="house_extra",
        skippable=True,
    ),
    Step(
        key="room_area",
        applies_to=lambda d: _prop(d, "room") and _rent(d),
        prompt_key="prompt.room_area",
        input_type="number",
        store_path="details.room_area",
        edit_label_key="edit_field.room_area",
        validator=_val_room_area,
    ),
    Step(
        key="apartment_rooms",
        applies_to=lambda d: _prop(d, "room") and _rent(d),
        prompt_key="prompt.apartment_rooms",
        input_type="choice",
        store_path="details.apartment_rooms",
        edit_label_key="edit_field.apartment_rooms",
        choices=_opts(options.APARTMENT_ROOMS, APARTMENT_ROOM_LABELS),
        choice_kind="apartment_rooms",
    ),
    Step(
        key="roommates",
        applies_to=lambda d: _prop(d, "room") and _rent(d),
        prompt_key="prompt.roommates",
        input_type="integer",
        store_path="details.roommates",
        edit_label_key="edit_field.roommates",
        validator=_val_roommates,
    ),
    Step(
        key="audience",
        applies_to=lambda d: _prop(d, "room") and _rent(d),
        prompt_key="prompt.audience",
        input_type="choice",
        store_path="details.audience",
        edit_label_key="edit_field.audience",
        choices=_opts(options.AUDIENCE, AUDIENCE_LABELS),
        choice_kind="audience",
    ),
    Step(
        key="room_amenities",
        applies_to=lambda d: _prop(d, "room") and _rent(d),
        prompt_key="prompt.amenities",
        input_type="multi",
        store_path="details.amenities",
        edit_label_key="edit_field.amenities",
        choices=_opts(options.ROOM_AMENITIES, ROOM_AMENITY_LABELS),
        choice_kind="room_amenity",
        skippable=True,
    ),
    Step(
        key="commercial_type",
        applies_to=lambda d: _prop(d, "commercial"),
        prompt_key="prompt.commercial_type",
        input_type="choice",
        store_path="details.commercial_type",
        edit_label_key="edit_field.commercial_type",
        choices=_opts(options.COMMERCIAL_TYPES, COMMERCIAL_TYPE_LABELS),
        choice_kind="commercial_type",
    ),
    Step(
        key="separate_entrance",
        applies_to=lambda d: _prop(d, "commercial"),
        prompt_key="prompt.separate_entrance",
        input_type="choice",
        store_path="details.separate_entrance",
        edit_label_key="edit_field.separate_entrance",
        choices=_opts(options.YES_NO, YES_NO_LABELS),
        choice_kind="yes_no",
    ),
    Step(
        key="commercial_amenities",
        applies_to=lambda d: _prop(d, "commercial"),
        prompt_key="prompt.amenities",
        input_type="multi",
        store_path="details.amenities",
        edit_label_key="edit_field.amenities",
        choices=_opts(options.COMMERCIAL_AMENITIES, COMMERCIAL_AMENITY_LABELS),
        choice_kind="commercial_amenity",
        skippable=True,
    ),
    Step(
        key="land_purpose",
        applies_to=lambda d: _prop(d, "land") and _sale(d),
        prompt_key="prompt.land_purpose",
        input_type="choice",
        store_path="details.land_purpose",
        edit_label_key="edit_field.land_purpose",
        choices=_opts(options.LAND_PURPOSE, LAND_PURPOSE_LABELS),
        choice_kind="land_purpose",
    ),
    Step(
        key="land_communications",
        applies_to=lambda d: _prop(d, "land") and _sale(d),
        prompt_key="prompt.communications",
        input_type="multi",
        store_path="details.land_communications",
        edit_label_key="edit_field.communications",
        choices=_opts(options.LAND_COMMUNICATIONS, LAND_COMMUNICATION_LABELS),
        choice_kind="land_communication",
        skippable=True,
    ),
    Step(
        key="land_act",
        applies_to=lambda d: _prop(d, "land") and _sale(d),
        prompt_key="prompt.land_act",
        input_type="choice",
        store_path="details.land_act",
        edit_label_key="edit_field.land_act",
        choices=_opts(options.LAND_ACT, LAND_ACT_LABELS),
        choice_kind="land_act",
    ),
    Step(
        key="fenced",
        applies_to=lambda d: _prop(d, "land") and _sale(d),
        prompt_key="prompt.fenced",
        input_type="choice",
        store_path="details.fenced",
        edit_label_key="edit_field.fenced",
        choices=_opts(options.YES_NO, YES_NO_LABELS),
        choice_kind="yes_no",
    ),
    Step(
        key="price",
        applies_to=_has_deal_and_property,
        prompt_key=_prompt_price,
        input_type="integer",
        store_path="price",
        edit_label_key="edit_field.price",
        validator=lambda text, d: (
            _val_price_rent(text, d) if d.get("deal_type") == "rent" else _val_price_sale(text, d)
        ),
    ),
    Step(
        key="deposit",
        applies_to=_rent,
        prompt_key="prompt.deposit",
        input_type="integer",
        store_path="deposit",
        edit_label_key="edit_field.deposit",
        validator=_val_deposit,
        extra_buttons=_deposit_extras,
    ),
    Step(
        key="min_term",
        applies_to=_rent,
        prompt_key="prompt.min_term",
        input_type="choice",
        store_path="details.min_term",
        edit_label_key="edit_field.min_term",
        choices=_opts(options.MIN_TERM, MIN_TERM_LABELS),
        choice_kind="min_term",
    ),
    Step(
        key="utilities_included",
        applies_to=_rent,
        prompt_key="prompt.utilities_included",
        input_type="choice",
        store_path="details.utilities_included",
        edit_label_key="edit_field.utilities_included",
        choices=_opts(options.YES_NO, YES_NO_LABELS),
        choice_kind="yes_no",
    ),
    Step(
        key="pets",
        applies_to=lambda d: _rent(d) and d.get("property_type") not in ("commercial", "room"),
        prompt_key="prompt.pets",
        input_type="choice",
        store_path="details.pets",
        edit_label_key="edit_field.pets",
        choices=_opts(options.PETS, PETS_LABELS),
        choice_kind="pets",
    ),
    Step(
        key="children",
        applies_to=lambda d: _rent(d)
        and d.get("property_type") in ("apartment", "house"),
        prompt_key="prompt.children",
        input_type="choice",
        store_path="details.children",
        edit_label_key="edit_field.children",
        choices=_opts(options.YES_NO, YES_NO_LABELS),
        choice_kind="yes_no",
    ),
    Step(
        key="available_from",
        applies_to=_rent,
        prompt_key="prompt.available_from",
        input_type="date",
        store_path="details.available_from",
        edit_label_key="edit_field.available_from",
        validator=_val_date_available,
        extra_buttons=_available_extras,
    ),
    Step(
        key="bargain",
        applies_to=_sale,
        prompt_key="prompt.bargain",
        input_type="choice",
        store_path="details.bargain",
        edit_label_key="edit_field.bargain",
        choices=_opts(options.BARGAIN, BARGAIN_LABELS),
        choice_kind="bargain",
    ),
    Step(
        key="documents",
        applies_to=lambda d: _sale(d) and d.get("property_type") != "land",
        prompt_key="prompt.documents",
        input_type="choice",
        store_path="details.documents",
        edit_label_key="edit_field.documents",
        choices=_opts(options.DOCUMENTS, DOCUMENT_LABELS),
        choice_kind="documents",
    ),
    Step(
        key="encumbrance",
        applies_to=_sale,
        prompt_key="prompt.encumbrance",
        input_type="choice",
        store_path="details.encumbrance",
        edit_label_key="edit_field.encumbrance",
        choices=_opts(options.ENCUMBRANCE, ENCUMBRANCE_LABELS),
        choice_kind="encumbrance",
    ),
    Step(
        key="mortgage",
        applies_to=lambda d: _sale(d)
        and d.get("property_type") in ("apartment", "house"),
        prompt_key="prompt.mortgage",
        input_type="choice",
        store_path="details.mortgage",
        edit_label_key="edit_field.mortgage",
        choices=_opts(options.MORTGAGE, MORTGAGE_LABELS),
        choice_kind="mortgage",
    ),
    Step(
        key="description",
        applies_to=_has_deal_and_property,
        prompt_key="prompt.description",
        input_type="text",
        store_path="description",
        edit_label_key="edit_field.description",
        validator=_val_description,
        skippable=True,
    ),
    Step(
        key="contact_phone",
        applies_to=_has_deal_and_property,
        prompt_key="prompt.contact_phone",
        input_type="choice",
        store_path="_contact_phone_mode",
        edit_label_key="edit_field.contact_phone",
        choices=_contact_phone_choices,
        choice_kind="contact_phone",
    ),
    Step(
        key="contact_phone_input",
        applies_to=_need_contact_phone_input,
        prompt_key="prompt.contact_phone_enter",
        input_type="phone",
        store_path="contact_phone",
        edit_label_key="edit_field.contact_phone",
        validator=_val_phone,
    ),
    Step(
        key="whatsapp",
        applies_to=_has_deal_and_property,
        prompt_key="prompt.whatsapp",
        input_type="choice",
        store_path="whatsapp",
        edit_label_key="edit_field.whatsapp",
        choices=_opts(options.YES_NO, YES_NO_LABELS),
        choice_kind="yes_no",
        normalize_choice=lambda v: v == "yes",
    ),
    Step(
        key="show_username",
        applies_to=lambda d: _has_deal_and_property(d) and _has_username(d),
        prompt_key="prompt.show_username",
        input_type="choice",
        store_path="show_username",
        edit_label_key="edit_field.show_username",
        choices=_opts(options.YES_NO, YES_NO_LABELS),
        choice_kind="yes_no",
        normalize_choice=lambda v: v == "yes",
    ),
)

_STEP_INDEX: dict[str, Step] = {s.key: s for s in STEPS}


def get_step(key: str) -> Step:
    if key not in _STEP_INDEX:
        raise KeyError(f"Unknown step: {key}")
    return _STEP_INDEX[key]


def get_applicable_steps(draft: dict[str, Any]) -> list[Step]:
    return [step for step in STEPS if step.applies_to(draft)]


def next_step(draft: dict[str, Any], after_key: str | None = None) -> Step | None:
    applicable = get_applicable_steps(draft)
    if not after_key:
        return applicable[0] if applicable else None
    keys = [s.key for s in applicable]
    if after_key not in keys:
        return applicable[0] if applicable else None
    idx = keys.index(after_key)
    if idx + 1 >= len(applicable):
        return None
    return applicable[idx + 1]


def step_progress(draft: dict[str, Any], current_key: str) -> tuple[int, int]:
    applicable = get_applicable_steps(draft)
    keys = [s.key for s in applicable]
    total = len(applicable)
    if current_key not in keys:
        return 1, total
    return keys.index(current_key) + 1, total