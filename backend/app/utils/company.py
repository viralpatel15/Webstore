"""Helpers to fetch company settings and pricing rules from the DB.

Used by pdf_generator, portal, notifications, and quotation_service.
"""
from __future__ import annotations
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select
from app.models.settings import CompanySettings, PricingRule, ApprovalThreshold


_DEFAULTS = {
    "name": "My Company",
    "tagline": "",
    "address": "",
    "phone": "",
    "email": "",
    "gst_number": "",
    "logo_url": "",
    "brand_primary": "#1e3a5f",
    "brand_accent": "#c8960c",
    "frontend_url": "http://localhost:3000",
    "quotation_validity_days": 30,
    "quotation_prefix": "QTN",
    "order_prefix": "ORD",
    "inquiry_prefix": "INQ",
    "invoice_prefix": "INV",
    "default_terms": {},
}

_DEFAULT_DISCOUNTS = {
    "retail": 0.0,
    "dealer": 25.0,
    "architect": 20.0,
    "builder": 28.0,
    "contractor": 22.0,
}

_DEFAULT_THRESHOLDS = {
    "auto_approve_max": 10.0,
    "manager_max": 20.0,
}


async def get_company_dict(db: AsyncSession) -> dict:
    """Return company settings as a plain dict (safe for passing to PDF generator)."""
    result = await db.execute(select(CompanySettings).where(CompanySettings.id == 1))
    co = result.scalar_one_or_none()
    if not co:
        return dict(_DEFAULTS)
    return {
        "name": co.name or _DEFAULTS["name"],
        "tagline": co.tagline or _DEFAULTS["tagline"],
        "address": co.address or _DEFAULTS["address"],
        "phone": co.phone or _DEFAULTS["phone"],
        "email": co.email or _DEFAULTS["email"],
        "gst_number": co.gst_number or _DEFAULTS["gst_number"],
        "logo_url": co.logo_url or _DEFAULTS["logo_url"],
        "brand_primary": co.brand_primary or _DEFAULTS["brand_primary"],
        "brand_accent": co.brand_accent or _DEFAULTS["brand_accent"],
        "frontend_url": co.frontend_url or _DEFAULTS["frontend_url"],
        "quotation_validity_days": co.quotation_validity_days,
        "quotation_prefix": co.quotation_prefix or _DEFAULTS["quotation_prefix"],
        "order_prefix": co.order_prefix or _DEFAULTS["order_prefix"],
        "inquiry_prefix": co.inquiry_prefix or _DEFAULTS["inquiry_prefix"],
        "invoice_prefix": co.invoice_prefix or _DEFAULTS["invoice_prefix"],
        "default_terms": co.default_terms or {},
        "bank_name": co.bank_name,
        "bank_account": co.bank_account,
        "bank_ifsc": co.bank_ifsc,
        "bank_branch": co.bank_branch,
        "pan_number": co.pan_number,
        "city": co.city,
        "state": co.state,
        "pincode": co.pincode,
        "website": co.website,
    }


async def get_category_discounts(db: AsyncSession) -> dict[str, float]:
    """Return {category: discount_percent} from DB, falling back to defaults."""
    result = await db.execute(select(PricingRule).where(PricingRule.is_active == True))
    rows = result.scalars().all()
    if not rows:
        return dict(_DEFAULT_DISCOUNTS)
    return {r.customer_category: r.discount_percent for r in rows}


async def get_approval_thresholds(db: AsyncSession) -> dict[str, float]:
    """Return {'auto_approve_max': float, 'manager_max': float} from DB."""
    result = await db.execute(select(ApprovalThreshold))
    rows = result.scalars().all()
    data = {r.name: r.value for r in rows}
    return {
        "auto_approve_max": data.get("auto_approve_max", _DEFAULT_THRESHOLDS["auto_approve_max"]),
        "manager_max": data.get("manager_max", _DEFAULT_THRESHOLDS["manager_max"]),
    }


def get_company_dict_sync(db_session) -> dict:
    """Sync version for Celery workers — accepts a sync SQLAlchemy session."""
    from app.models.settings import CompanySettings
    co = db_session.execute(
        select(CompanySettings).where(CompanySettings.id == 1)
    ).scalar_one_or_none()
    if not co:
        return dict(_DEFAULTS)
    return {
        "name": co.name or _DEFAULTS["name"],
        "tagline": co.tagline or "",
        "address": co.address or "",
        "phone": co.phone or "",
        "email": co.email or "",
        "gst_number": co.gst_number or "",
        "logo_url": co.logo_url or "",
        "frontend_url": co.frontend_url or "http://localhost:3000",
    }
