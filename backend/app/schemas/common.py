from pydantic import BaseModel
from typing import Generic, TypeVar, Optional

T = TypeVar("T")


class PaginatedResponse(BaseModel, Generic[T]):
    items: list[T]
    total: int
    page: int
    size: int
    pages: int


class MessageResponse(BaseModel):
    message: str


class DashboardStats(BaseModel):
    total_sales: float
    total_orders: int
    pending_orders: int
    pending_services: int
    monthly_revenue: float
    new_customers: int
    new_inquiries: int
