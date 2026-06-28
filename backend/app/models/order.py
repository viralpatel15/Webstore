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
    shipped = "shipped"
    delivered = "delivered"
    cancelled = "cancelled"
    refunded = "refunded"


class PaymentStatus(str, enum.Enum):
    unpaid = "unpaid"
    paid = "paid"
    partial = "partial"
    refunded = "refunded"


class Order(Base):
    __tablename__ = "orders"

    id: Mapped[int] = mapped_column(primary_key=True)
    order_number: Mapped[str] = mapped_column(String(50), unique=True, index=True)
    customer_id: Mapped[int] = mapped_column(ForeignKey("users.id"))
    status: Mapped[OrderStatus] = mapped_column(Enum(OrderStatus), default=OrderStatus.pending)
    payment_status: Mapped[PaymentStatus] = mapped_column(Enum(PaymentStatus), default=PaymentStatus.unpaid)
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
    shipped_at: Mapped[DateTime | None] = mapped_column(DateTime(timezone=True))
    delivered_at: Mapped[DateTime | None] = mapped_column(DateTime(timezone=True))
    cancelled_at: Mapped[DateTime | None] = mapped_column(DateTime(timezone=True))
    tracking_number: Mapped[str | None] = mapped_column(String(100))
    version_no: Mapped[int] = mapped_column(Integer, default=1)
    deleted_at: Mapped[DateTime | None] = mapped_column(DateTime(timezone=True))
    created_at: Mapped[DateTime] = mapped_column(DateTime(timezone=True), server_default=func.now())
    updated_at: Mapped[DateTime] = mapped_column(DateTime(timezone=True), onupdate=func.now(), server_default=func.now())

    customer: Mapped["User"] = relationship("User", foreign_keys="Order.customer_id", back_populates="orders")
    assigned_user: Mapped["User | None"] = relationship("User", foreign_keys="Order.assigned_to")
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
