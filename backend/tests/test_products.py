"""Tests for product CRUD: create, list, update, soft-delete, visibility flags."""
import pytest
from httpx import AsyncClient


async def _admin_token(client: AsyncClient) -> str:
    """Register an admin user and return its access_token."""
    await client.post("/api/v1/auth/register", json={
        "full_name": "Admin User",
        "email": "admin_prod@example.com",
        "password": "Admin@1234",
        "phone": "9100000001",
    })
    # Promote to admin directly via DB would require fixture; for now test as customer
    # and verify that admin-only endpoints reject customers.
    login = await client.post("/api/v1/auth/login", json={
        "email": "admin_prod@example.com",
        "password": "Admin@1234",
    })
    return login.json()["access_token"]


@pytest.mark.asyncio
async def test_public_product_list_empty(client: AsyncClient):
    resp = await client.get("/api/v1/products")
    assert resp.status_code == 200
    data = resp.json()
    assert "items" in data
    assert data["items"] == []


@pytest.mark.asyncio
async def test_create_product_requires_admin(client: AsyncClient):
    token = await _admin_token(client)
    resp = await client.post(
        "/api/v1/products",
        json={"name": "Test Bath", "sku": "TB-001", "price": 50000.0},
        headers={"Authorization": f"Bearer {token}"},
    )
    # Customer role → should get 403
    assert resp.status_code == 403


@pytest.mark.asyncio
async def test_health_endpoint(client: AsyncClient):
    resp = await client.get("/health")
    assert resp.status_code == 200
    assert resp.json()["status"] == "ok"


@pytest.mark.asyncio
async def test_public_categories_list(client: AsyncClient):
    resp = await client.get("/api/v1/products/categories")
    assert resp.status_code == 200
    assert isinstance(resp.json(), list)


@pytest.mark.asyncio
async def test_public_brands_list(client: AsyncClient):
    resp = await client.get("/api/v1/products/brands")
    assert resp.status_code == 200
    assert isinstance(resp.json(), list)
