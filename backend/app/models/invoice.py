"""GST-compliant tax invoice linked to a Sales Order."""
from sqlalchemy import String, Integer, ForeignKey, Text, Enum, DateTime, Boolean, JSON
from sqlalchemy import Numeric as _Numeric
from sqlalchemy.orm import Mapped, mapped_column, relationship
from sqlalchemy.sql import func
from app.core.database import Base
import enum


class InvoiceStatus(str, enum.Enum):
    draft = "draft"
    issued = "issued"
    paid = "paid"
    cancelled = "cancelled"


class Invoice(Base):
    __tablename__ = "invoices"

    id: Mapped[int] = mapped_column(primary_key=True)
    invoice_number: Mapped[str] = mapped_column(String(60), unique=True, index=True)
    order_id: Mapped[int | None] = mapped_column(ForeignKey("orders.id"))
    quotation_id: Mapped[int | None] = mapped_column(ForeignKey("quotations.id"))
    customer_id: Mapped[int] = mapped_column(ForeignKey("users.id"))

    status: Mapped[InvoiceStatus] = mapped_column(
        Enum(InvoiceStatus), default=InvoiceStatus.draft, index=True
    )

    invoice_date: Mapped[DateTime] = mapped_column(DateTime(timezone=True), server_default=func.now())
    due_date: Mapped[DateTime | None] = mapped_column(DateTime(timezone=True))

    # Billing address snapshot
    billing_name: Mapped[str | None] = mapped_column(String(255))
    billing_address: Mapped[str | None] = mapped_column(Text)
    billing_gst: Mapped[str | None] = mapped_column(String(20))

    place_of_supply: Mapped[str | None] = mapped_column(String(100))
    is_interstate: Mapped[bool] = mapped_column(Boolean, default=False)

    # Line items snapshot (JSON array)
    items: Mapped[list | None] = mapped_column(JSON)

    subtotal: Mapped[float] = mapped_column(_Numeric(12,2), default=0)
    discount_total: Mapped[float] = mapped_column(_Numeric(12,2), default=0)
    taxable_amount: Mapped[float] = mapped_column(_Numeric(12,2), default=0)
    cgst: Mapped[float] = mapped_column(_Numeric(12,2), default=0)
    sgst: Mapped[float] = mapped_column(_Numeric(12,2), default=0)
    igst: Mapped[float] = mapped_column(_Numeric(12,2), default=0)
    tax_total: Mapped[float] = mapped_column(_Numeric(12,2), default=0)
    grand_total: Mapped[float] = mapped_column(_Numeric(12,2), default=0)

    notes: Mapped[str | None] = mapped_column(Text)
    terms: Mapped[dict | None] = mapped_column(JSON)

    # GST compliance
    reverse_charge: Mapped[bool] = mapped_column(Boolean, default=False)
    e_invoice_irn: Mapped[str | None] = mapped_column(String(100))       # IRN from IRP for e-invoicing
    e_invoice_ack_no: Mapped[str | None] = mapped_column(String(50))
    e_invoice_ack_at: Mapped[DateTime | None] = mapped_column(DateTime(timezone=True))
    eway_bill_number: Mapped[str | None] = mapped_column(String(50))
    eway_bill_valid_till: Mapped[DateTime | None] = mapped_column(DateTime(timezone=True))
    deleted_at: Mapped[DateTime | None] = mapped_column(DateTime(timezone=True))

    created_by: Mapped[int | None] = mapped_column(ForeignKey("users.id"))
    created_at: Mapped[DateTime] = mapped_column(DateTime(timezone=True), server_default=func.now())
    updated_at: Mapped[DateTime] = mapped_column(
        DateTime(timezone=True), onupdate=func.now(), server_default=func.now()
    )

    customer: Mapped["User"] = relationship("User", foreign_keys=[customer_id])
    order: Mapped["Order | None"] = relationship("Order", foreign_keys=[order_id])


class PaymentRecord(Base):
    """Tracks partial payments against an order (advance + balance)."""
    __tablename__ = "payment_records"

    id: Mapped[int] = mapped_column(primary_key=True)
    order_id: Mapped[int] = mapped_column(ForeignKey("orders.id", ondelete="CASCADE"), index=True)
    invoice_id: Mapped[int | None] = mapped_column(ForeignKey("invoices.id"))
    amount: Mapped[float] = mapped_column(_Numeric(12,2))
    payment_mode: Mapped[str] = mapped_column(String(50), default="bank_transfer")
    reference_number: Mapped[str | None] = mapped_column(String(100))
    bank_reference: Mapped[str | None] = mapped_column(String(100))   # UTR / bank transaction ID
    reconciliation_status: Mapped[str] = mapped_column(String(20), default="pending")  # pending | matched | disputed
    attachment_url: Mapped[str | None] = mapped_column(String(500))   # payment proof (screenshot/receipt)
    payment_date: Mapped[DateTime] = mapped_column(DateTime(timezone=True), server_default=func.now())
    remarks: Mapped[str | None] = mapped_column(Text)
    recorded_by: Mapped[int | None] = mapped_column(ForeignKey("users.id"))

    created_at: Mapped[DateTime] = mapped_column(DateTime(timezone=True), server_default=func.now())

    order: Mapped["Order"] = relationship("Order", foreign_keys=[order_id])
