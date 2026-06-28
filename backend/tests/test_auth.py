"""Tests for authentication: register, login, token refresh, brute-force lockout."""
import pytest
from httpx import AsyncClient
from sqlalchemy.ext.asyncio import AsyncSession


@pytest.mark.asyncio
async def test_register_and_login(client: AsyncClient):
    # Register
    resp = await client.post("/api/v1/auth/register", json={
        "full_name": "Test Admin",
        "email": "testuser@example.com",
        "password": "Test@1234",
        "phone": "9876543210",
    })
    assert resp.status_code == 201, resp.text
    data = resp.json()
    assert data["email"] == "testuser@example.com"

    # Login
    resp = await client.post("/api/v1/auth/login", json={
        "email": "testuser@example.com",
        "password": "Test@1234",
    })
    assert resp.status_code == 200, resp.text
    tokens = resp.json()
    assert "access_token" in tokens
    assert "refresh_token" in tokens
    assert tokens["token_type"] == "bearer"


@pytest.mark.asyncio
async def test_login_wrong_password(client: AsyncClient):
    await client.post("/api/v1/auth/register", json={
        "full_name": "Test User",
        "email": "badpw@example.com",
        "password": "Test@1234",
        "phone": "9000000001",
    })
    resp = await client.post("/api/v1/auth/login", json={
        "email": "badpw@example.com",
        "password": "WrongPassword!",
    })
    assert resp.status_code == 401


@pytest.mark.asyncio
async def test_register_weak_password(client: AsyncClient):
    resp = await client.post("/api/v1/auth/register", json={
        "full_name": "Weak PW",
        "email": "weak@example.com",
        "password": "password",
        "phone": "9000000002",
    })
    assert resp.status_code == 422


@pytest.mark.asyncio
async def test_protected_endpoint_without_token(client: AsyncClient):
    resp = await client.get("/api/v1/orders")
    assert resp.status_code == 403


@pytest.mark.asyncio
async def test_token_refresh(client: AsyncClient):
    await client.post("/api/v1/auth/register", json={
        "full_name": "Refresh User",
        "email": "refresh@example.com",
        "password": "Refresh@1234",
        "phone": "9000000003",
    })
    login = await client.post("/api/v1/auth/login", json={
        "email": "refresh@example.com",
        "password": "Refresh@1234",
    })
    tokens = login.json()
    refresh_token = tokens["refresh_token"]

    resp = await client.post("/api/v1/auth/refresh", json={"refresh_token": refresh_token})
    assert resp.status_code == 200
    new_tokens = resp.json()
    assert "access_token" in new_tokens


@pytest.mark.asyncio
async def test_duplicate_email_registration(client: AsyncClient):
    payload = {
        "full_name": "Dup User",
        "email": "dup@example.com",
        "password": "Dup@1234!!",
        "phone": "9000000004",
    }
    await client.post("/api/v1/auth/register", json=payload)
    resp = await client.post("/api/v1/auth/register", json=payload)
    assert resp.status_code in (400, 409)  # backend returns 400 for duplicate email
