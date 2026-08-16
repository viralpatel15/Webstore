from pydantic import BaseModel, EmailStr
from typing import Optional
from datetime import datetime
from app.models.inquiry import InquirySource, InquiryStatus


class InquiryCreate(BaseModel):
    name: str
    email: Optional[EmailStr] = None
    phone: Optional[str] = None
    message: Optional[str] = None
    source: InquirySource = InquirySource.website
    product_ids: Optional[list[int]] = None


class InquiryUpdate(BaseModel):
    status: Optional[InquiryStatus] = None
    customer_id: Optional[int] = None
    assigned_to: Optional[int] = None
    follow_up_date: Optional[datetime] = None
    notes: Optional[str] = None
    converted_to_order_id: Optional[int] = None


class InquiryOut(BaseModel):
    id: int
    inquiry_number: str
    name: str
    email: Optional[str]
    phone: Optional[str]
    message: Optional[str]
    source: InquirySource
    status: InquiryStatus
    assigned_to: Optional[int]
    follow_up_date: Optional[datetime]
    notes: Optional[str]
    converted_to_order_id: Optional[int]
    created_at: datetime
    updated_at: datetime
    model_config = {"from_attributes": True}
