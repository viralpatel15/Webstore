from pydantic import BaseModel
from typing import Optional
from datetime import datetime
from app.models.service import ServiceStatus


class ServiceBookingCreate(BaseModel):
    product_id: Optional[int] = None
    complaint: str
    preferred_date: Optional[datetime] = None
    preferred_time: Optional[str] = None
    notes: Optional[str] = None


class ServiceBookingUpdate(BaseModel):
    status: Optional[ServiceStatus] = None
    assigned_engineer_id: Optional[int] = None
    engineer_notes: Optional[str] = None
    customer_signature_url: Optional[str] = None
    completed_at: Optional[datetime] = None


class ServiceImageOut(BaseModel):
    id: int
    url: str
    image_type: str
    created_at: datetime
    model_config = {"from_attributes": True}


class ServiceBookingOut(BaseModel):
    id: int
    booking_number: str
    customer_id: int
    product_id: Optional[int]
    complaint: str
    preferred_date: Optional[datetime]
    preferred_time: Optional[str]
    status: ServiceStatus
    assigned_engineer_id: Optional[int]
    notes: Optional[str]
    engineer_notes: Optional[str]
    is_warranty: bool
    completed_at: Optional[datetime]
    images: list[ServiceImageOut] = []
    created_at: datetime
    updated_at: datetime
    model_config = {"from_attributes": True}
