from __future__ import annotations

from typing import Final

DealType = str
PropertyType = str
OwnerType = str
City = str
District = str

DEAL_TYPES: Final[tuple[DealType, ...]] = ("rent", "sale")

CITIES: Final[tuple[City, ...]] = (
    "astana",
    "almaty",
    "shymkent",
    "karaganda",
    "aktobe",
    "taraz",
    "pavlodar",
    "oskemen",
    "semey",
    "atyrau",
    "kostanay",
    "kyzylorda",
    "petropavl",
    "aktau",
    "turkistan",
    "oral",
)

DISTRICTS_BY_CITY: Final[dict[City, tuple[District, ...]]] = {
    "astana": ("esil", "almaty", "saryarka", "baikonur", "nura", "koshi"),
    "almaty": (
        "almaly",
        "bostandyk",
        "medeu",
        "auezov",
        "turksib",
        "zhetysu",
        "nauryzbai",
        "alatau",
    ),
    "shymkent": ("abai", "al_farabi", "enbekshi", "karatau"),
    "karaganda": ("kazybek_bi", "oktyabr", "alihan"),
    "aktobe": ("center", "north", "south", "other"),
    "taraz": ("center", "north", "south", "other"),
    "pavlodar": ("center", "north", "south", "other"),
    "oskemen": ("center", "north", "south", "other"),
    "semey": ("center", "north", "south", "other"),
    "atyrau": ("center", "north", "south", "other"),
    "kostanay": ("center", "north", "south", "other"),
    "kyzylorda": ("center", "north", "south", "other"),
    "petropavl": ("center", "north", "south", "other"),
    "aktau": ("center", "north", "south", "other"),
    "turkistan": ("center", "north", "south", "other"),
    "oral": ("center", "north", "south", "other"),
}

# Flat union for labels / hashtags
DISTRICTS: Final[tuple[District, ...]] = tuple(
    dict.fromkeys(d for districts in DISTRICTS_BY_CITY.values() for d in districts)
)

PROPERTY_TYPES: Final[tuple[PropertyType, ...]] = (
    "apartment",
    "house",
    "room",
    "commercial",
    "land",
)

PROPERTY_TYPES_BY_DEAL: Final[dict[DealType, tuple[PropertyType, ...]]] = {
    "rent": ("apartment", "house", "room", "commercial"),
    "sale": ("apartment", "house", "commercial", "land"),
}

OWNER_TYPES: Final[tuple[OwnerType, ...]] = ("owner", "agent", "developer")

OWNER_TYPES_BY_DEAL: Final[dict[DealType, tuple[OwnerType, ...]]] = {
    "rent": ("owner", "agent"),
    "sale": ("owner", "agent", "developer"),
}

ROOMS_CHOICES: Final[tuple[str, ...]] = (
    "studio",
    "1",
    "2",
    "3",
    "4",
    "5+",
)

BUILDING_TYPES: Final[tuple[str, ...]] = (
    "monolith",
    "brick",
    "panel",
    "other",
)

CONDITIONS: Final[tuple[str, ...]] = (
    "euro",
    "good",
    "cosmetic",
    "needs_repair",
    "rough",
)

FURNISHED: Final[tuple[str, ...]] = ("full", "partial", "none")

APPLIANCES: Final[tuple[str, ...]] = (
    "fridge",
    "washer",
    "dishwasher",
    "ac",
    "tv",
    "stove",
)

AMENITIES_APARTMENT: Final[tuple[str, ...]] = (
    "elevator",
    "parking",
    "concierge",
    "security",
    "balcony",
    "yard",
    "playground",
    "internet",
)

HOUSE_FLOORS: Final[tuple[str, ...]] = ("1", "2", "3", "4+")

WALL_MATERIALS: Final[tuple[str, ...]] = (
    "brick",
    "block",
    "wood",
    "frame",
    "monolith",
    "other",
)

BATHROOMS: Final[tuple[str, ...]] = ("1", "2", "3", "4+")

HEATING: Final[tuple[str, ...]] = (
    "central",
    "gas",
    "electric",
    "stove",
    "none",
)

COMMUNICATIONS: Final[tuple[str, ...]] = (
    "gas",
    "electric",
    "water",
    "well",
    "sewer",
    "internet",
)

HOUSE_EXTRAS: Final[tuple[str, ...]] = (
    "garage",
    "bathhouse",
    "pool",
    "basement",
    "summer_kitchen",
    "fenced_plot",
    "parking",
    "gazebo",
)

APARTMENT_ROOMS: Final[tuple[str, ...]] = ("2", "3", "4", "5+")

AUDIENCE: Final[tuple[str, ...]] = ("any", "women", "men", "family")

ROOM_AMENITIES: Final[tuple[str, ...]] = (
    "internet",
    "washer",
    "ac",
    "fridge",
    "balcony",
    "elevator",
    "parking",
)

COMMERCIAL_TYPES: Final[tuple[str, ...]] = (
    "office",
    "retail",
    "warehouse",
    "cafe",
    "flexible",
    "other",
)

COMMERCIAL_AMENITIES: Final[tuple[str, ...]] = (
    "parking",
    "street_windows",
    "ventilation",
    "ac",
    "security",
    "internet",
    "toilet",
    "furniture",
)

LAND_PURPOSE: Final[tuple[str, ...]] = (
    "izhs",
    "dacha",
    "commercial",
    "agri",
    "other",
)

LAND_COMMUNICATIONS: Final[tuple[str, ...]] = (
    "gas",
    "electric",
    "water",
    "sewer",
    "road",
)

LAND_ACT: Final[tuple[str, ...]] = ("ready", "in_progress")

MIN_TERM: Final[tuple[str, ...]] = ("1", "3", "6", "12", "any")

PETS: Final[tuple[str, ...]] = ("yes", "no", "negotiable")

YES_NO: Final[tuple[str, ...]] = ("yes", "no")

BARGAIN: Final[tuple[str, ...]] = ("possible", "fixed")

DOCUMENTS: Final[tuple[str, ...]] = ("ready", "in_progress")

ENCUMBRANCE: Final[tuple[str, ...]] = ("no", "yes")

MORTGAGE: Final[tuple[str, ...]] = ("yes", "no")

CONTACT_PHONE_CHOICE: Final[tuple[str, ...]] = ("my_phone", "other_phone")

LISTING_STATUSES: Final[tuple[str, ...]] = (
    "PENDING_REVIEW",
    "PUBLISHING",
    "ACTIVE",
    "REJECTED",
    "WITHDRAWN",
    "EXPIRED",
)

REJECT_REASONS: Final[tuple[str, ...]] = (
    "wrong_info",
    "bad_photos",
    "spam_duplicate",
    "other",
)


def label_key(kind: str, value: str) -> str:
    return f"choice.{kind}.{value}"


DEAL_TYPE_LABELS = {v: label_key("deal_type", v) for v in DEAL_TYPES}
PROPERTY_TYPE_LABELS = {v: label_key("property_type", v) for v in PROPERTY_TYPES}
OWNER_TYPE_LABELS = {v: label_key("owner_type", v) for v in OWNER_TYPES}
CITY_LABELS = {v: label_key("city", v) for v in CITIES}
DISTRICT_LABELS = {v: label_key("district", v) for v in DISTRICTS}


def districts_for_city(city: str | None) -> tuple[District, ...]:
    if not city:
        return DISTRICTS_BY_CITY["astana"]
    return DISTRICTS_BY_CITY.get(city, DISTRICTS_BY_CITY["astana"])
ROOMS_LABELS = {v: label_key("rooms", v) for v in ROOMS_CHOICES}
BUILDING_TYPE_LABELS = {v: label_key("building_type", v) for v in BUILDING_TYPES}
CONDITION_LABELS = {v: label_key("condition", v) for v in CONDITIONS}
FURNISHED_LABELS = {v: label_key("furnished", v) for v in FURNISHED}
APPLIANCE_LABELS = {v: label_key("appliance", v) for v in APPLIANCES}
AMENITY_APARTMENT_LABELS = {v: label_key("amenity_apt", v) for v in AMENITIES_APARTMENT}
HOUSE_FLOOR_LABELS = {v: label_key("house_floors", v) for v in HOUSE_FLOORS}
WALL_MATERIAL_LABELS = {v: label_key("wall_material", v) for v in WALL_MATERIALS}
BATHROOM_LABELS = {v: label_key("bathrooms", v) for v in BATHROOMS}
HEATING_LABELS = {v: label_key("heating", v) for v in HEATING}
COMMUNICATION_LABELS = {v: label_key("communication", v) for v in COMMUNICATIONS}
HOUSE_EXTRA_LABELS = {v: label_key("house_extra", v) for v in HOUSE_EXTRAS}
APARTMENT_ROOM_LABELS = {v: label_key("apartment_rooms", v) for v in APARTMENT_ROOMS}
AUDIENCE_LABELS = {v: label_key("audience", v) for v in AUDIENCE}
ROOM_AMENITY_LABELS = {v: label_key("room_amenity", v) for v in ROOM_AMENITIES}
COMMERCIAL_TYPE_LABELS = {v: label_key("commercial_type", v) for v in COMMERCIAL_TYPES}
COMMERCIAL_AMENITY_LABELS = {
    v: label_key("commercial_amenity", v) for v in COMMERCIAL_AMENITIES
}
LAND_PURPOSE_LABELS = {v: label_key("land_purpose", v) for v in LAND_PURPOSE}
LAND_COMMUNICATION_LABELS = {
    v: label_key("land_communication", v) for v in LAND_COMMUNICATIONS
}
LAND_ACT_LABELS = {v: label_key("land_act", v) for v in LAND_ACT}
MIN_TERM_LABELS = {v: label_key("min_term", v) for v in MIN_TERM}
PETS_LABELS = {v: label_key("pets", v) for v in PETS}
YES_NO_LABELS = {v: label_key("yes_no", v) for v in YES_NO}
BARGAIN_LABELS = {v: label_key("bargain", v) for v in BARGAIN}
DOCUMENT_LABELS = {v: label_key("documents", v) for v in DOCUMENTS}
ENCUMBRANCE_LABELS = {v: label_key("encumbrance", v) for v in ENCUMBRANCE}
MORTGAGE_LABELS = {v: label_key("mortgage", v) for v in MORTGAGE}
LISTING_STATUS_LABELS = {v: label_key("listing_status", v) for v in LISTING_STATUSES}
REJECT_REASON_LABELS = {v: label_key("reject_reason", v) for v in REJECT_REASONS}