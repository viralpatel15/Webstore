from pydantic import BaseModel
from typing import Optional, Any
from datetime import datetime
from app.models.order import OrderStatus, PaymentStatus


class OrderItemCreate(BaseModel):
    product_id: int
    variant_id: Optional[int] = None
    quantity: int = 1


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
    customer_id: Optional[int] = None   # admin can specify; otherwise defaults to current_user
    items: list[OrderItemCreate]
    shipping_address: Optional[str] = None
    billing_address: Optional[str] = None
    notes: Optional[str] = None
    requires_installation: bool = False
    preferred_delivery_date: Optional[datetime] = None


class OrderUpdate(BaseModel):
    status: Optional[OrderStatus] = None
    payment_status: Optional[PaymentStatus] = None
    assigned_to: Optional[int] = None
    notes: Optional[str] = None
    tracking_number: Optional[str] = None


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
    shipping_address: Optional[str]
    notes: Optional[str]
    requires_installation: bool
    preferred_delivery_date: Optional[datetime]
    tracking_number: Optional[str] = None
    confirmed_at: Optional[datetime] = None
    shipped_at: Optional[datetime] = None
    delivered_at: Optional[datetime] = None
    cancelled_at: Optional[datetime] = None
    items: list[OrderItemOut] = []
    customer: Optional[CustomerBrief] = None
    created_at: datetime
    updated_at: datetime
    model_config = {"from_attributes": True}
