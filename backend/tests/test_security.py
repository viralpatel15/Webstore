"""Tests for security utilities: JWT tokens, password hashing, validation."""
import pytest
import time
from app.core.security import (
    create_access_token, create_refresh_token, decode_token,
    create_portal_token, decode_portal_token,
    get_password_hash, verify_password,
    validate_password_strength,
)


def test_access_token_round_trip():
    token = create_access_token(subject=42)
    payload = decode_token(token)
    assert payload["sub"] == "42"
    assert payload["type"] == "access"


def test_refresh_token_type():
    token = create_refresh_token(subject=7)
    payload = decode_token(token)
    assert payload["type"] == "refresh"
    assert payload["sub"] == "7"


def test_portal_token_round_trip():
    token = create_portal_token(quotation_id=123)
    qid = decode_portal_token(token)
    assert qid == 123


def test_password_hash_and_verify():
    pw = "MySecret@123"
    hashed = get_password_hash(pw)
    assert verify_password(pw, hashed)
    assert not verify_password("WrongPassword!", hashed)


def test_password_strength_valid():
    validate_password_strength("Valid@1234")


def test_password_strength_no_uppercase():
    with pytest.raises(ValueError, match="uppercase"):
        validate_password_strength("nouppercase@1")


def test_password_strength_no_digit():
    with pytest.raises(ValueError, match="digit"):
        validate_password_strength("NoDigitHere!")


def test_password_strength_no_special():
    with pytest.raises(ValueError, match="special"):
        validate_password_strength("NoSpecial1234A")


def test_password_strength_too_short():
    with pytest.raises(ValueError, match="8"):
        validate_password_strength("Sh@1")


def test_token_has_expiry():
    token = create_access_token(subject=1)
    payload = decode_token(token)
    assert "exp" in payload
    assert payload["exp"] > time.time()
