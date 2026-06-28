from sqlalchemy import String, Integer, ForeignKey, Text, Enum, DateTime, Boolean, JSON
from sqlalchemy import Numeric as _Numeric
from sqlalchemy.orm import Mapped, mapped_column, relationship
from sqlalchemy.sql import func
from app.core.database import Base
import enum


class QuotationStatus(str, enum.Enum):
    draft = "draft"
    pending_approval = "pending_approval"
    approved = "approved"
    sent = "sent"
    viewed = "viewed"
    negotiation = "negotiation"
    revised = "revised"
    accepted = "accepted"
    rejected = "rejected"
    expired = "expired"
    converted = "converted"  # Converted to Sales Order


class CustomerCategory(str, enum.Enum):
    retail = "retail"
    dealer = "dealer"
    architect = "architect"
    builder = "builder"
    contractor = "contractor"


class ApprovalLevel(str, enum.Enum):
    auto = "auto"
    manager = "manager"
    director = "director"


class ApprovalStatus(str, enum.Enum):
    pending = "pending"
    approved = "approved"
    rejected = "rejected"


class Quotation(Base):
    __tablename__ = "quotations"

    id: Mapped[int] = mapped_column(primary_key=True)
    # Base number stays constant across revisions e.g. QTN-2026-0001
    quotation_number: Mapped[str] = mapped_column(String(50), index=True)
    version: Mapped[int] = mapped_column(Integer, default=1)
    # Full reference incl. version e.g. QTN-2026-0001-V2 (unique)
    reference: Mapped[str] = mapped_column(String(60), unique=True, index=True)
    is_latest: Mapped[bool] = mapped_column(Boolean, default=True)
    parent_id: Mapped[int | None] = mapped_column(ForeignKey("quotations.id"))

    customer_id: Mapped[int] = mapped_column(ForeignKey("users.id"))
    customer_category: Mapped[CustomerCategory] = mapped_column(
        Enum(CustomerCategory), default=CustomerCategory.retail
    )
    sales_person_id: Mapped[int | None] = mapped_column(ForeignKey("users.id"))

    status: Mapped[QuotationStatus] = mapped_column(
        Enum(QuotationStatus), default=QuotationStatus.draft, index=True
    )

    project_name: Mapped[str | None] = mapped_column(String(255))
    project_location: Mapped[str | None] = mapped_column(String(255))
    # Customer state drives intra- vs inter-state GST split
    place_of_supply: Mapped[str | None] = mapped_column(String(100))
    is_interstate: Mapped[bool] = mapped_column(Boolean, default=False)

    quotation_date: Mapped[DateTime] = mapped_column(DateTime(timezone=True), server_default=func.now())
    valid_till: Mapped[DateTime | None] = mapped_column(DateTime(timezone=True))

    # Money (all computed in service layer)
    subtotal: Mapped[float] = mapped_column(_Numeric(12,2), default=0)
    discount_total: Mapped[float] = mapped_column(_Numeric(12,2), default=0)
    taxable_amount: Mapped[float] = mapped_column(_Numeric(12,2), default=0)
    cgst: Mapped[float] = mapped_column(_Numeric(12,2), default=0)
    sgst: Mapped[float] = mapped_column(_Numeric(12,2), default=0)
    igst: Mapped[float] = mapped_column(_Numeric(12,2), default=0)
    tax_total: Mapped[float] = mapped_column(_Numeric(12,2), default=0)
    # Additional charges: [{"label": "Transportation", "amount": 1500}, ...]
    additional_charges: Mapped[list | None] = mapped_column(JSON)
    additional_charges_total: Mapped[float] = mapped_column(_Numeric(12,2), default=0)
    grand_total: Mapped[float] = mapped_column(_Numeric(12,2), default=0)

    # Margin (internal only — never rendered on customer PDF)
    cost_total: Mapped[float] = mapped_column(_Numeric(12,2), default=0)
    gross_profit: Mapped[float] = mapped_column(_Numeric(12,2), default=0)
    margin_percent: Mapped[float] = mapped_column(_Numeric(12,2), default=0)

    # Overall discount drives the approval level required
    effective_discount_percent: Mapped[float] = mapped_column(_Numeric(12,2), default=0)
    approval_level: Mapped[ApprovalLevel] = mapped_column(Enum(ApprovalLevel), default=ApprovalLevel.auto)

    # Reusable T&C templates resolved to text at quote time
    terms: Mapped[dict | None] = mapped_column(JSON)
    notes: Mapped[str | None] = mapped_column(Text)
    converted_order_id: Mapped[int | None] = mapped_column(ForeignKey("orders.id"))
    # Incremented on every save; callers must echo it back to detect concurrent edits
    version_no: Mapped[int] = mapped_column(Integer, default=1)

    deleted_at: Mapped[DateTime | None] = mapped_column(DateTime(timezone=True))
    created_by: Mapped[int | None] = mapped_column(ForeignKey("users.id"))
    created_at: Mapped[DateTime] = mapped_column(DateTime(timezone=True), server_default=func.now())
    updated_at: Mapped[DateTime] = mapped_column(
        DateTime(timezone=True), onupdate=func.now(), server_default=func.now()
    )

    customer: Mapped["User"] = relationship("User", foreign_keys="Quotation.customer_id")
    sales_person: Mapped["User | None"] = relationship("User", foreign_keys="Quotation.sales_person_id")
    items: Mapped[list["QuotationItem"]] = relationship(
        "QuotationItem", back_populates="quotation", cascade="all, delete-orphan"
    )
    approvals: Mapped[list["QuotationApproval"]] = relationship(
        "QuotationApproval", back_populates="quotation", cascade="all, delete-orphan"
    )


class QuotationItem(Base):
    __tablename__ = "quotation_items"

    id: Mapped[int] = mapped_column(primary_key=True)
    quotation_id: Mapped[int] = mapped_column(ForeignKey("quotations.id", ondelete="CASCADE"))
    product_id: Mapped[int | None] = mapped_column(ForeignKey("products.id"))

    # Snapshot so a quote stays stable even if the product later changes
    product_name: Mapped[str] = mapped_column(String(255))
    product_image: Mapped[str | None] = mapped_column(String(500))
    description: Mapped[str | None] = mapped_column(Text)

    quantity: Mapped[float] = mapped_column(_Numeric(12,4), default=1)
    unit: Mapped[str] = mapped_column(String(20), default="nos")
    rate: Mapped[float] = mapped_column(_Numeric(12,2), default=0)
    discount_percent: Mapped[float] = mapped_column(_Numeric(12,2), default=0)
    discount_amount: Mapped[float] = mapped_column(_Numeric(12,2), default=0)
    tax_percent: Mapped[float] = mapped_column(_Numeric(5,2), default=18)

    line_subtotal: Mapped[float] = mapped_column(_Numeric(12,2), default=0)  # qty * rate
    line_taxable: Mapped[float] = mapped_column(_Numeric(12,2), default=0)   # after discount
    line_tax: Mapped[float] = mapped_column(_Numeric(12,2), default=0)
    line_total: Mapped[float] = mapped_column(_Numeric(12,2), default=0)     # taxable + tax

    cost_price: Mapped[float] = mapped_column(_Numeric(12,2), default=0)     # internal margin calc
    sort_order: Mapped[int] = mapped_column(Integer, default=0)

    quotation: Mapped["Quotation"] = relationship("Quotation", back_populates="items")
    product: Mapped["Product | None"] = relationship("Product")


class QuotationApproval(Base):
    __tablename__ = "quotation_approvals"

    id: Mapped[int] = mapped_column(primary_key=True)
    quotation_id: Mapped[int] = mapped_column(ForeignKey("quotations.id", ondelete="CASCADE"))
    level: Mapped[ApprovalLevel] = mapped_column(Enum(ApprovalLevel))
    status: Mapped[ApprovalStatus] = mapped_column(Enum(ApprovalStatus), default=ApprovalStatus.pending)
    approver_id: Mapped[int | None] = mapped_column(ForeignKey("users.id"))
    discount_percent: Mapped[float] = mapped_column(_Numeric(12,2), default=0)
    comment: Mapped[str | None] = mapped_column(Text)
    created_at: Mapped[DateTime] = mapped_column(DateTime(timezone=True), server_default=func.now())
    decided_at: Mapped[DateTime | None] = mapped_column(DateTime(timezone=True))

    quotation: Mapped["Quotation"] = relationship("Quotation", back_populates="approvals")
    approver: Mapped["User | None"] = relationship("User", foreign_keys="QuotationApproval.approver_id")
