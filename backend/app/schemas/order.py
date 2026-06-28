from pydantic import BaseModel, field_validator
from typing import Optional, Any
from datetime import datetime
from app.models.order import OrderStatus, PaymentStatus


class OrderItemCreate(BaseModel):
    product_id: int
    variant_id: Optional[int] = None
    quantity: int = 1

    @field_validator("quantity")
    @classmethod
    def qty_positive(cls, v: int) -> int:
        if v <= 0:
            raise ValueError("Quantity must be at least 1")
        return v


class OrderItemUpdate(BaseModel):
    quantity: Optional[int] = None
    unit_price: Optional[float] = None

    @field_validator("quantity")
    @classmethod
    def qty_positive(cls, v: Optional[int]) -> Optional[int]:
        if v is not None and v <= 0:
            raise ValueError("Quantity must be at least 1")
        return v


class OrderItemOut(BaseModel):
    id: int
    product_id: int
    variant_id: Optional[int]
    quantity: int
    unit_price: float
    total_price: float
    product_snapshot: Optional[dict[str, Any]]
    model_config = {"from_attributes": True}


class OrderCreate(BaseModel):
    customer_id: Optional[int] = None
    items: list[OrderItemCreate]
    shipping_address: Optional[str] = None
    billing_address: Optional[str] = None
    notes: Optional[str] = None
    requires_installation: bool = False
    preferred_delivery_date: Optional[datetime] = None


class OrderUpdate(BaseModel):
    """Fields editable on a pending/draft order."""
    shipping_address: Optional[str] = None
    billing_address: Optional[str] = None
    notes: Optional[str] = None
    internal_notes: Optional[str] = None
    requires_installation: Optional[bool] = None
    preferred_delivery_date: Optional[datetime] = None
    assigned_to: Optional[int] = None
    discount: Optional[float] = None
    tax: Optional[float] = None
    # Post-confirm only fields
    tracking_number: Optional[str] = None
    courier_company: Optional[str] = None
    shipping_date: Optional[datetime] = None
    expected_delivery_date: Optional[datetime] = None
    # Status (validated via transition rules in endpoint)
    status: Optional[OrderStatus] = None


class ConfirmOrderRequest(BaseModel):
    pass  # No extra payload needed — confirmation is the action itself


class CancelOrderRequest(BaseModel):
    reason: str

    @field_validator("reason")
    @classmethod
    def reason_required(cls, v: str) -> str:
        if not v.strip():
            raise ValueError("Cancellation reason is required")
        return v.strip()


class PaymentStatusUpdate(BaseModel):
    payment_status: PaymentStatus
    payment_method: Optional[str] = None
    payment_reference: Optional[str] = None
    payment_date: Optional[datetime] = None
    transaction_id: Optional[str] = None
    amount_paid: Optional[float] = None
    refund_amount: Optional[float] = None
    refund_date: Optional[datetime] = None
    refund_reference: Optional[str] = None
    note: Optional[str] = None  # logged in audit trail


class ShipmentUpdate(BaseModel):
    tracking_number: Optional[str] = None
    courier_company: Optional[str] = None
    shipping_date: Optional[datetime] = None
    expected_delivery_date: Optional[datetime] = None


class CustomerBrief(BaseModel):
    id: int
    full_name: str
    email: str
    phone: Optional[str] = None
    model_config = {"from_attributes": True}


class OrderOut(BaseModel):
    id: int
    order_number: str
    status: OrderStatus
    payment_status: PaymentStatus
    subtotal: float
    discount: float
    tax: float
    total: float
    amount_paid: float
    refund_amount: float
    shipping_address: Optional[str]
    billing_address: Optional[str]
    notes: Optional[str]
    internal_notes: Optional[str]
    requires_installation: bool
    preferred_delivery_date: Optional[datetime]
    tracking_number: Optional[str]
    courier_company: Optional[str]
    shipping_date: Optional[datetime]
    expected_delivery_date: Optional[datetime]
    payment_method: Optional[str]
    payment_reference: Optional[str]
    payment_date: Optional[datetime]
    transaction_id: Optional[str]
    refund_date: Optional[datetime]
    refund_reference: Optional[str]
    cancellation_reason: Optional[str]
    confirmed_at: Optional[datetime]
    packed_at: Optional[datetime]
    shipped_at: Optional[datetime]
    delivered_at: Optional[datetime]
    completed_at: Optional[datetime]
    cancelled_at: Optional[datetime]
    confirmed_by: Optional[int]
    cancelled_by: Optional[int]
    assigned_to: Optional[int]
    version_no: int
    items: list[OrderItemOut] = []
    customer: Optional[CustomerBrief] = None
    created_at: datetime
    updated_at: datetime
    model_config = {"from_attributes": True}
