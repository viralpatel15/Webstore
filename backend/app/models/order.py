from sqlalchemy import String, Integer, ForeignKey, Text, Enum, DateTime, Boolean, JSON
from sqlalchemy import Numeric as _Numeric
from sqlalchemy.orm import Mapped, mapped_column, relationship
from sqlalchemy.sql import func
from app.core.database import Base
import enum


class OrderStatus(str, enum.Enum):
    pending = "pending"
    confirmed = "confirmed"
    processing = "processing"
    packed = "packed"
    shipped = "shipped"
    delivered = "delivered"
    completed = "completed"
    cancelled = "cancelled"
    refunded = "refunded"


class PaymentStatus(str, enum.Enum):
    pending = "pending"
    partially_paid = "partially_paid"
    paid = "paid"
    failed = "failed"
    refunded = "refunded"
    partially_refunded = "partially_refunded"


# Allowed status transitions (from -> set of allowed to)
ALLOWED_TRANSITIONS: dict[str, set[str]] = {
    "pending":    {"confirmed", "cancelled"},
    "confirmed":  {"processing", "cancelled"},
    "processing": {"packed", "cancelled"},
    "packed":     {"shipped"},
    "shipped":    {"delivered"},
    "delivered":  {"completed", "refunded"},
    "completed":  set(),
    "cancelled":  set(),
    "refunded":   set(),
}


class Order(Base):
    __tablename__ = "orders"

    id: Mapped[int] = mapped_column(primary_key=True)
    order_number: Mapped[str] = mapped_column(String(50), unique=True, index=True)
    customer_id: Mapped[int] = mapped_column(ForeignKey("users.id"))
    status: Mapped[OrderStatus] = mapped_column(Enum(OrderStatus), default=OrderStatus.pending)
    payment_status: Mapped[PaymentStatus] = mapped_column(Enum(PaymentStatus), default=PaymentStatus.pending)
    subtotal: Mapped[float] = mapped_column(_Numeric(12,2), default=0)
    discount: Mapped[float] = mapped_column(_Numeric(12,2), default=0)
    tax: Mapped[float] = mapped_column(_Numeric(12,2), default=0)
    total: Mapped[float] = mapped_column(_Numeric(12,2), default=0)
    shipping_address: Mapped[str | None] = mapped_column(Text)
    billing_address: Mapped[str | None] = mapped_column(Text)
    notes: Mapped[str | None] = mapped_column(Text)
    requires_installation: Mapped[bool] = mapped_column(Boolean, default=False)
    preferred_delivery_date: Mapped[DateTime | None] = mapped_column(DateTime(timezone=True))
    site_images: Mapped[list | None] = mapped_column(JSON)
    assigned_to: Mapped[int | None] = mapped_column(ForeignKey("users.id"))
    confirmed_at: Mapped[DateTime | None] = mapped_column(DateTime(timezone=True))
    confirmed_by: Mapped[int | None] = mapped_column(ForeignKey("users.id"))
    packed_at: Mapped[DateTime | None] = mapped_column(DateTime(timezone=True))
    shipped_at: Mapped[DateTime | None] = mapped_column(DateTime(timezone=True))
    delivered_at: Mapped[DateTime | None] = mapped_column(DateTime(timezone=True))
    completed_at: Mapped[DateTime | None] = mapped_column(DateTime(timezone=True))
    cancelled_at: Mapped[DateTime | None] = mapped_column(DateTime(timezone=True))
    cancelled_by: Mapped[int | None] = mapped_column(ForeignKey("users.id"))
    cancellation_reason: Mapped[str | None] = mapped_column(String(500))
    # Shipment
    tracking_number: Mapped[str | None] = mapped_column(String(100))
    courier_company: Mapped[str | None] = mapped_column(String(100))
    shipping_date: Mapped[DateTime | None] = mapped_column(DateTime(timezone=True))
    expected_delivery_date: Mapped[DateTime | None] = mapped_column(DateTime(timezone=True))
    # Payment
    payment_method: Mapped[str | None] = mapped_column(String(100))
    payment_reference: Mapped[str | None] = mapped_column(String(200))
    payment_date: Mapped[DateTime | None] = mapped_column(DateTime(timezone=True))
    transaction_id: Mapped[str | None] = mapped_column(String(200))
    amount_paid: Mapped[float] = mapped_column(_Numeric(12, 2), default=0)
    refund_amount: Mapped[float] = mapped_column(_Numeric(12, 2), default=0)
    refund_date: Mapped[DateTime | None] = mapped_column(DateTime(timezone=True))
    refund_reference: Mapped[str | None] = mapped_column(String(200))
    internal_notes: Mapped[str | None] = mapped_column(Text)
    version_no: Mapped[int] = mapped_column(Integer, default=1)
    deleted_at: Mapped[DateTime | None] = mapped_column(DateTime(timezone=True))
    created_at: Mapped[DateTime] = mapped_column(DateTime(timezone=True), server_default=func.now())
    updated_at: Mapped[DateTime] = mapped_column(DateTime(timezone=True), onupdate=func.now(), server_default=func.now())

    customer: Mapped["User"] = relationship("User", foreign_keys="Order.customer_id", back_populates="orders")
    assigned_user: Mapped["User | None"] = relationship("User", foreign_keys="Order.assigned_to")
    confirmer: Mapped["User | None"] = relationship("User", foreign_keys="Order.confirmed_by")
    canceller: Mapped["User | None"] = relationship("User", foreign_keys="Order.cancelled_by")
    items: Mapped[list["OrderItem"]] = relationship("OrderItem", back_populates="order", cascade="all, delete-orphan")


class OrderItem(Base):
    __tablename__ = "order_items"

    id: Mapped[int] = mapped_column(primary_key=True)
    order_id: Mapped[int] = mapped_column(ForeignKey("orders.id", ondelete="CASCADE"))
    product_id: Mapped[int] = mapped_column(ForeignKey("products.id"))
    variant_id: Mapped[int | None] = mapped_column(ForeignKey("product_variants.id"))
    quantity: Mapped[int] = mapped_column(Integer, default=1)
    unit_price: Mapped[float] = mapped_column(_Numeric(12,2))
    total_price: Mapped[float] = mapped_column(_Numeric(12,2))
    product_snapshot: Mapped[dict | None] = mapped_column(JSON)

    order: Mapped["Order"] = relationship("Order", back_populates="items")
    product: Mapped["Product"] = relationship("Product", back_populates="order_items")
