"""Runtime-configurable company settings and pricing rules.

These replace all previously hardcoded values in pdf_generator, portal,
notifications, and quotation_service.
"""
from sqlalchemy import String, Text, Boolean, Integer, JSON, DateTime
from sqlalchemy import Numeric as _Numeric
from sqlalchemy.orm import Mapped, mapped_column
from sqlalchemy.sql import func
from app.core.database import Base


class CompanySettings(Base):
    """One row per company (single-tenant for now, keyed by id=1)."""
    __tablename__ = "company_settings"

    id: Mapped[int] = mapped_column(primary_key=True)
    name: Mapped[str] = mapped_column(String(255), default="My Company")
    tagline: Mapped[str | None] = mapped_column(String(255))
    address: Mapped[str | None] = mapped_column(Text)
    city: Mapped[str | None] = mapped_column(String(100))
    state: Mapped[str | None] = mapped_column(String(100))
    pincode: Mapped[str | None] = mapped_column(String(10))
    phone: Mapped[str | None] = mapped_column(String(30))
    email: Mapped[str | None] = mapped_column(String(255))
    website: Mapped[str | None] = mapped_column(String(255))
    gst_number: Mapped[str | None] = mapped_column(String(20))
    pan_number: Mapped[str | None] = mapped_column(String(20))
    bank_name: Mapped[str | None] = mapped_column(String(150))
    bank_account: Mapped[str | None] = mapped_column(String(50))
    bank_ifsc: Mapped[str | None] = mapped_column(String(20))
    bank_branch: Mapped[str | None] = mapped_column(String(150))
    logo_url: Mapped[str | None] = mapped_column(String(500))
    # Brand colours (hex) used in PDF
    brand_primary: Mapped[str] = mapped_column(String(10), default="#1e3a5f")
    brand_accent: Mapped[str] = mapped_column(String(10), default="#c8960c")
    # Default quotation validity in days
    quotation_validity_days: Mapped[int] = mapped_column(Integer, default=30)
    # Quotation / order / inquiry number prefixes
    quotation_prefix: Mapped[str] = mapped_column(String(20), default="QTN")
    order_prefix: Mapped[str] = mapped_column(String(20), default="ORD")
    inquiry_prefix: Mapped[str] = mapped_column(String(20), default="INQ")
    invoice_prefix: Mapped[str] = mapped_column(String(20), default="INV")
    # Default T&C text (JSON map: {"delivery": "...", "payment": "...", ...})
    default_terms: Mapped[dict | None] = mapped_column(JSON)
    # Social media URLs
    facebook_url: Mapped[str | None] = mapped_column(String(500))
    instagram_url: Mapped[str | None] = mapped_column(String(500))
    youtube_url: Mapped[str | None] = mapped_column(String(500))
    # Frontend URL used to build customer-portal links
    frontend_url: Mapped[str] = mapped_column(String(255), default="http://localhost:3000")

    updated_at: Mapped[DateTime] = mapped_column(
        DateTime(timezone=True), onupdate=func.now(), server_default=func.now()
    )


class PricingRule(Base):
    """Per-category discount percentage and approval thresholds.

    The single PricingConfig row (id=1) stores approval thresholds;
    one PricingRule row per CustomerCategory stores the default discount.
    """
    __tablename__ = "pricing_rules"

    id: Mapped[int] = mapped_column(primary_key=True)
    customer_category: Mapped[str] = mapped_column(String(50), unique=True, index=True)
    # Default discount % off MRP for this category (0-100)
    discount_percent: Mapped[float] = mapped_column(_Numeric(12,2), default=0)
    is_active: Mapped[bool] = mapped_column(Boolean, default=True)

    updated_at: Mapped[DateTime] = mapped_column(
        DateTime(timezone=True), onupdate=func.now(), server_default=func.now()
    )


class ApprovalThreshold(Base):
    """Discount thresholds that drive the approval workflow.

    id=1: auto_approve_max (<=this -> auto)
    id=2: manager_max     (<=this -> manager; else -> director)
    """
    __tablename__ = "approval_thresholds"

    id: Mapped[int] = mapped_column(primary_key=True)
    name: Mapped[str] = mapped_column(String(50), unique=True)
    value: Mapped[float] = mapped_column(_Numeric(12,2))
    description: Mapped[str | None] = mapped_column(String(255))

    updated_at: Mapped[DateTime] = mapped_column(
        DateTime(timezone=True), onupdate=func.now(), server_default=func.now()
    )
