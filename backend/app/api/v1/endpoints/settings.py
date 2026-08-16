"""Admin-managed runtime configuration: company info, pricing rules, user management."""
from __future__ import annotations

import secrets
from typing import Optional

from fastapi import APIRouter, Depends, HTTPException, UploadFile, File
from pydantic import BaseModel, EmailStr
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select

from app.core.database import get_db
from app.api.deps import require_admin
from app.models.user import User, UserRole
from app.models.settings import CompanySettings, PricingRule, ApprovalThreshold
from app.core.security import get_password_hash
from app.utils.storage import upload_file

router = APIRouter(prefix="/settings", tags=["settings"])

# ── Seed helpers ──────────────────────────────────────────────────────────────

DEFAULT_PRICING = [
    {"customer_category": "retail",     "discount_percent": 0.0},
    {"customer_category": "dealer",     "discount_percent": 25.0},
    {"customer_category": "architect",  "discount_percent": 20.0},
    {"customer_category": "builder",    "discount_percent": 28.0},
    {"customer_category": "contractor", "discount_percent": 22.0},
]

DEFAULT_THRESHOLDS = [
    {"name": "auto_approve_max", "value": 10.0,  "description": "Discounts up to this % are auto-approved"},
    {"name": "manager_max",      "value": 20.0,  "description": "Discounts above auto_approve_max up to this % need manager approval; above this needs director"},
]


async def _get_or_create_company(db: AsyncSession) -> CompanySettings:
    result = await db.execute(select(CompanySettings).where(CompanySettings.id == 1))
    co = result.scalar_one_or_none()
    if not co:
        co = CompanySettings(id=1)
        db.add(co)
        await db.flush()
        await db.refresh(co)
    return co


async def _seed_pricing(db: AsyncSession):
    for row in DEFAULT_PRICING:
        exists = (await db.execute(
            select(PricingRule).where(PricingRule.customer_category == row["customer_category"])
        )).scalar_one_or_none()
        if not exists:
            db.add(PricingRule(**row))

    for row in DEFAULT_THRESHOLDS:
        exists = (await db.execute(
            select(ApprovalThreshold).where(ApprovalThreshold.name == row["name"])
        )).scalar_one_or_none()
        if not exists:
            db.add(ApprovalThreshold(**row))

    await db.flush()


# ── Schemas ───────────────────────────────────────────────────────────────────

class CompanySettingsIn(BaseModel):
    name: Optional[str] = None
    tagline: Optional[str] = None
    address: Optional[str] = None
    city: Optional[str] = None
    state: Optional[str] = None
    pincode: Optional[str] = None
    phone: Optional[str] = None
    email: Optional[str] = None
    website: Optional[str] = None
    gst_number: Optional[str] = None
    pan_number: Optional[str] = None
    bank_name: Optional[str] = None
    bank_account: Optional[str] = None
    bank_ifsc: Optional[str] = None
    bank_branch: Optional[str] = None
    brand_primary: Optional[str] = None
    brand_accent: Optional[str] = None
    quotation_validity_days: Optional[int] = None
    quotation_prefix: Optional[str] = None
    order_prefix: Optional[str] = None
    inquiry_prefix: Optional[str] = None
    invoice_prefix: Optional[str] = None
    default_terms: Optional[dict] = None
    frontend_url: Optional[str] = None
    facebook_url: Optional[str] = None
    instagram_url: Optional[str] = None
    youtube_url: Optional[str] = None


class PricingRuleIn(BaseModel):
    customer_category: str
    discount_percent: float


class ApprovalThresholdIn(BaseModel):
    auto_approve_max: float
    manager_max: float


class UserInviteIn(BaseModel):
    full_name: str
    email: EmailStr
    phone: Optional[str] = None
    role: UserRole = UserRole.sales


class UserRoleUpdateIn(BaseModel):
    role: UserRole


def _co_dict(co: CompanySettings) -> dict:
    return {
        "name": co.name, "tagline": co.tagline, "address": co.address,
        "city": co.city, "state": co.state, "pincode": co.pincode,
        "phone": co.phone, "email": co.email, "website": co.website,
        "gst_number": co.gst_number, "pan_number": co.pan_number,
        "bank_name": co.bank_name, "bank_account": co.bank_account,
        "bank_ifsc": co.bank_ifsc, "bank_branch": co.bank_branch,
        "logo_url": co.logo_url, "brand_primary": co.brand_primary,
        "brand_accent": co.brand_accent,
        "quotation_validity_days": co.quotation_validity_days,
        "quotation_prefix": co.quotation_prefix, "order_prefix": co.order_prefix,
        "inquiry_prefix": co.inquiry_prefix, "invoice_prefix": co.invoice_prefix,
        "default_terms": co.default_terms, "frontend_url": co.frontend_url,
        "facebook_url": co.facebook_url, "instagram_url": co.instagram_url,
        "youtube_url": co.youtube_url,
    }


# ── Public brand endpoint (no auth — used by Navbar/Footer) ──────────────────

@router.get("/public-brand")
async def get_public_brand(db: AsyncSession = Depends(get_db)):
    """Returns brand + contact + social info — publicly readable, no auth required."""
    co = await _get_or_create_company(db)
    return {
        "name": co.name,
        "tagline": co.tagline,
        "logo_url": co.logo_url,
        "phone": co.phone,
        "email": co.email,
        "address": co.address,
        "city": co.city,
        "state": co.state,
        "pincode": co.pincode,
        "facebook_url": co.facebook_url,
        "instagram_url": co.instagram_url,
        "youtube_url": co.youtube_url,
    }


# ── Company Settings ──────────────────────────────────────────────────────────

@router.get("/company")
async def get_company_settings(
    db: AsyncSession = Depends(get_db),
    _: User = Depends(require_admin),
):
    co = await _get_or_create_company(db)
    return _co_dict(co)


@router.put("/company")
async def update_company_settings(
    payload: CompanySettingsIn,
    db: AsyncSession = Depends(get_db),
    _: User = Depends(require_admin),
):
    co = await _get_or_create_company(db)
    for field, val in payload.model_dump(exclude_unset=True).items():
        setattr(co, field, val)
    await db.flush()
    await db.refresh(co)
    return _co_dict(co)


@router.post("/company/logo")
async def upload_company_logo(
    file: UploadFile = File(...),
    db: AsyncSession = Depends(get_db),
    _: User = Depends(require_admin),
):
    url = await upload_file(file, folder="company")
    co = await _get_or_create_company(db)
    co.logo_url = url
    await db.flush()
    return {"logo_url": url}


# ── Pricing Rules ─────────────────────────────────────────────────────────────

@router.get("/pricing")
async def get_pricing_rules(
    db: AsyncSession = Depends(get_db),
    _: User = Depends(require_admin),
):
    await _seed_pricing(db)
    rules = (await db.execute(select(PricingRule))).scalars().all()
    thresholds = (await db.execute(select(ApprovalThreshold))).scalars().all()
    return {
        "category_discounts": [
            {"id": r.id, "customer_category": r.customer_category, "discount_percent": r.discount_percent, "is_active": r.is_active}
            for r in rules
        ],
        "approval_thresholds": {t.name: t.value for t in thresholds},
    }


@router.put("/pricing/category")
async def update_category_discount(
    payload: PricingRuleIn,
    db: AsyncSession = Depends(get_db),
    _: User = Depends(require_admin),
):
    rule = (await db.execute(
        select(PricingRule).where(PricingRule.customer_category == payload.customer_category)
    )).scalar_one_or_none()
    if not rule:
        rule = PricingRule(customer_category=payload.customer_category)
        db.add(rule)
    rule.discount_percent = payload.discount_percent
    await db.flush()
    await db.refresh(rule)
    return {"id": rule.id, "customer_category": rule.customer_category, "discount_percent": rule.discount_percent, "is_active": rule.is_active}


@router.put("/pricing/approval-thresholds")
async def update_approval_thresholds(
    payload: ApprovalThresholdIn,
    db: AsyncSession = Depends(get_db),
    _: User = Depends(require_admin),
):
    for name, value in [("auto_approve_max", payload.auto_approve_max), ("manager_max", payload.manager_max)]:
        row = (await db.execute(
            select(ApprovalThreshold).where(ApprovalThreshold.name == name)
        )).scalar_one_or_none()
        if not row:
            row = ApprovalThreshold(name=name)
            db.add(row)
        row.value = value
    await db.flush()
    return {"auto_approve_max": payload.auto_approve_max, "manager_max": payload.manager_max}


# ── User Management ───────────────────────────────────────────────────────────

@router.get("/users")
async def list_staff(
    db: AsyncSession = Depends(get_db),
    _: User = Depends(require_admin),
):
    """List all non-customer users (staff)."""
    result = await db.execute(
        select(User).where(User.role != UserRole.customer).order_by(User.created_at.desc())
    )
    users = result.scalars().all()
    return [{"id": u.id, "full_name": u.full_name, "email": u.email, "phone": u.phone, "role": u.role, "is_active": u.is_active} for u in users]


@router.post("/users/invite", status_code=201)
async def invite_user(
    payload: UserInviteIn,
    db: AsyncSession = Depends(get_db),
    admin_user: User = Depends(require_admin),
):
    """Create a staff account with a temporary password."""
    existing = (await db.execute(select(User).where(User.email == payload.email))).scalar_one_or_none()
    if existing:
        raise HTTPException(status_code=400, detail="Email already registered")

    # License check — count active staff users
    from sqlalchemy import func
    company = await _get_or_create_company(db)
    license_tier = getattr(company, "license_tier", "starter")
    max_staff = getattr(company, "max_staff_users", 5)
    if license_tier != "enterprise":
        staff_count = (await db.execute(
            select(func.count(User.id)).where(User.role != UserRole.customer, User.is_active == True)
        )).scalar_one()
        if staff_count >= max_staff:
            raise HTTPException(
                status_code=403,
                detail=f"User limit reached ({staff_count}/{max_staff}) for your {license_tier} plan. Upgrade to add more users.",
            )

    temp_password = secrets.token_urlsafe(10)
    user = User(
        full_name=payload.full_name,
        email=payload.email,
        phone=payload.phone,
        role=payload.role,
        hashed_password=get_password_hash(temp_password),
        is_active=True,
        is_verified=True,
    )
    db.add(user)
    await db.flush()
    await db.refresh(user)

    # TODO: send invite email with temp_password once SMTP is configured
    return {
        "id": user.id,
        "full_name": user.full_name,
        "email": user.email,
        "role": user.role,
        "temp_password": temp_password,   # returned once so admin can share it
    }


@router.patch("/users/{user_id}/role")
async def update_user_role(
    user_id: int,
    payload: UserRoleUpdateIn,
    db: AsyncSession = Depends(get_db),
    admin_user: User = Depends(require_admin),
):
    if user_id == admin_user.id:
        raise HTTPException(status_code=400, detail="Cannot change your own role")
    user = (await db.execute(select(User).where(User.id == user_id))).scalar_one_or_none()
    if not user:
        raise HTTPException(status_code=404, detail="User not found")
    user.role = payload.role
    await db.flush()
    return {"id": user.id, "role": user.role}


@router.delete("/users/{user_id}")
async def deactivate_user(
    user_id: int,
    db: AsyncSession = Depends(get_db),
    admin_user: User = Depends(require_admin),
):
    if user_id == admin_user.id:
        raise HTTPException(status_code=400, detail="Cannot deactivate yourself")
    user = (await db.execute(select(User).where(User.id == user_id))).scalar_one_or_none()
    if not user:
        raise HTTPException(status_code=404, detail="User not found")
    user.is_active = False
    await db.flush()
    return {"id": user_id, "is_active": False}
