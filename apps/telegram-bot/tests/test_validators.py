from __future__ import annotations

from datetime import date, timedelta

import pytest

from bot.flows.validators import (
    clean_description,
    clean_text,
    normalize_input,
    normalize_kz_phone,
    parse_date,
    parse_int,
    parse_number,
    validate_floor_le_total,
    validate_kitchen_lt_total,
)


@pytest.mark.parametrize(
    ("raw", "expected"),
    [
        (" 62 ", "62"),
        ("62,5", "62,5"),
        ("250\u00a0000", "250 000"),
    ],
)
def test_normalize_input(raw: str, expected: str) -> None:
    assert normalize_input(raw) == expected


@pytest.mark.parametrize(
    ("text", "ok", "value"),
    [
        ("62", True, 62.0),
        ("62,5", True, 62.5),
        ("62.5", True, 62.5),
        ("250 000", True, 250000.0),
    ],
)
def test_parse_number_float_ok(text: str, ok: bool, value: float) -> None:
    result_ok, result_val, err = parse_number(
        text,
        allow_float=True,
        min_value=10,
        max_value=1_000_000,
        max_decimals=2,
    )
    assert result_ok is ok
    assert err is None
    assert result_val == value


@pytest.mark.parametrize(
    ("text", "error_key"),
    [
        ("62 м²", "error.number.units"),
        ("30 metr kvadrat", "error.number.units"),
        ("шестьдесят", "error.number.units"),
        ("6 2", "error.number.invalid_grouping"),
        ("250.000", "error.number.decimals"),
        ("-5", "error.number.negative"),
        ("1e5", "error.number.scientific"),
        ("0", "error.number.out_of_range"),
    ],
)
def test_parse_number_rejects(text: str, error_key: str) -> None:
    ok, _, err = parse_number(
        text,
        allow_float=True,
        min_value=10,
        max_value=500,
    )
    assert ok is False
    assert err == error_key


def test_parse_int_floor() -> None:
    ok, val, err = parse_int("9", min_value=1, max_value=100)
    assert ok and val == 9 and err is None


def test_parse_int_rejects_thousand_dot() -> None:
    ok, _, err = parse_int("250.000", min_value=1, max_value=10_000_000)
    assert not ok and err == "error.number.integer_required"


@pytest.mark.parametrize(
    ("text", "expected"),
    [
        ("+7 777 123 45 67", "+77771234567"),
        ("8 777 123 45 67", "+77771234567"),
        ("87771234567", "+77771234567"),
        ("77771234567", "+77771234567"),
        ("7771234567", "+77771234567"),
        ("+7(777)123-45-67", "+77771234567"),
    ],
)
def test_normalize_kz_phone_ok(text: str, expected: str) -> None:
    ok, val, err = normalize_kz_phone(text)
    assert ok and val == expected and err is None


@pytest.mark.parametrize(
    ("text", "expected"),
    [
        ("+998 50 719 30 44", "+998507193044"),
        ("+380501234567", "+380501234567"),
        ("998507193044", "+998507193044"),
    ],
)
def test_normalize_phone_international_ok(text: str, expected: str) -> None:
    ok, val, err = normalize_kz_phone(text)
    assert ok and val == expected and err is None


@pytest.mark.parametrize(
    "text",
    ["12345", "abc", "+12"],
)
def test_normalize_kz_phone_rejects(text: str) -> None:
    ok, _, err = normalize_kz_phone(text)
    assert not ok and err == "error.phone.invalid"


def test_clean_text_address_ok() -> None:
    ok, val, err = clean_text("ул. Сауран 64", min_len=5, max_len=100)
    assert ok and val == "ул. Сауран 64" and err is None


@pytest.mark.parametrize(
    ("text", "error_key"),
    [
        ("https://evil.com", "error.text.url"),
        ("@username", "error.text.handle"),
        ("87001234567", "error.text.phone_like"),
        ("аааааааааа", "error.text.repeat"),
    ],
)
def test_clean_text_rejects(text: str, error_key: str) -> None:
    ok, _, err = clean_text(text, min_len=5, max_len=100)
    assert not ok and err == error_key


def test_clean_description_ok() -> None:
    text = "Уютная квартира рядом с парком и школой."
    ok, val, err = clean_description(text)
    assert ok and val == text and err is None


def test_clean_description_rejects_link() -> None:
    ok, _, err = clean_description("t.me/spam " + "x" * 10)
    assert not ok and err == "error.text.url"


def test_parse_date_immediate() -> None:
    ok, val, err = parse_date("сразу")
    assert ok and val == "immediate" and err is None


def test_parse_date_future() -> None:
    future = (date.today() + timedelta(days=10)).strftime("%d.%m.%Y")
    ok, _, err = parse_date(future)
    assert ok and err is None


def test_parse_date_past() -> None:
    past = (date.today() - timedelta(days=1)).strftime("%d.%m.%Y")
    ok, _, err = parse_date(past)
    assert not ok and err == "error.date.past"


def test_parse_date_invalid_format() -> None:
    ok, _, err = parse_date("2026-12-09")
    assert not ok and err == "error.date.invalid"


def test_floor_checks() -> None:
    ok, _, err = validate_floor_le_total(12, 10)
    assert not ok and err == "error.floor.gt_total"
    ok2, _, err2 = validate_floor_le_total(5, 10)
    assert ok2 and err2 is None


def test_kitchen_area_check() -> None:
    ok, _, err = validate_kitchen_lt_total(62, 62)
    assert not ok and err == "error.kitchen.gte_total"


def test_i18n_parity() -> None:
    from bot.i18n import assert_parity

    assert_parity()