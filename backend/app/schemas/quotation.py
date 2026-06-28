from pydantic import BaseModel, Field
from typing import Optional, Any
from datetime import datetime
from app.models.quotation import (
    QuotationStatus, CustomerCategory, ApprovalLevel, ApprovalStatus,
)


class AdditionalCharge(BaseModel):
    label: str
    amount: float = 0.0


class QuotationItemCreate(BaseModel):
    product_id: Optional[int] = None
    # Optional overrides; when product_id is given these default from the product/category
    product_name: Optional[str] = None
    product_image: Optional[str] = None
    description: Optional[str] = None
    quantity: float = 1.0
    unit: str = "nos"
    rate: Optional[float] = None
    discount_percent: float = 0.0
    tax_percent: float = 18.0
    cost_price: Optional[float] = None


class QuotationItemOut(BaseModel):
    id: int
    product_id: Optional[int]
    product_name: str
    product_image: Optional[str]
    description: Optional[str]
    quantity: float
    unit: str
    rate: float
    discount_percent: float
    discount_amount: float
    tax_percent: float
    line_subtotal: float
    line_taxable: float
    line_tax: float
    line_total: float
    model_config = {"from_attributes": True}


class QuotationCreate(BaseModel):
    customer_id: int
    customer_category: CustomerCategory = CustomerCategory.retail
    sales_person_id: Optional[int] = None
    project_name: Optional[str] = None
    project_location: Optional[str] = None
    place_of_supply: Optional[str] = None
    is_interstate: bool = False
    valid_till: Optional[datetime] = None
    additional_charges: list[AdditionalCharge] = Field(default_factory=list)
    terms: Optional[dict[str, Any]] = None
    notes: Optional[str] = None
    items: list[QuotationItemCreate]


class QuotationUpdate(BaseModel):
    """Edits allowed only while draft/negotiation."""
    customer_category: Optional[CustomerCategory] = None
    sales_person_id: Optional[int] = None
    project_name: Optional[str] = None
    project_location: Optional[str] = None
    place_of_supply: Optional[str] = None
    is_interstate: Optional[bool] = None
    valid_till: Optional[datetime] = None
    additional_charges: Optional[list[AdditionalCharge]] = None
    terms: Optional[dict[str, Any]] = None
    notes: Optional[str] = None
    items: Optional[list[QuotationItemCreate]] = None


class ApprovalDecision(BaseModel):
    approve: bool
    comment: Optional[str] = None


class QuotationApprovalOut(BaseModel):
    id: int
    level: ApprovalLevel
    status: ApprovalStatus
    approver_id: Optional[int]
    discount_percent: float
    comment: Optional[str]
    created_at: datetime
    decided_at: Optional[datetime]
    model_config = {"from_attributes": True}


class QuotationOut(BaseModel):
    id: int
    quotation_number: str
    version: int
    reference: str
    is_latest: bool
    customer_id: int
    customer_category: CustomerCategory
    sales_person_id: Optional[int]
    status: QuotationStatus
    project_name: Optional[str]
    project_location: Optional[str]
    place_of_supply: Optional[str]
    is_interstate: bool
    quotation_date: datetime
    valid_till: Optional[datetime]
    subtotal: float
    discount_total: float
    taxable_amount: float
    cgst: float
    sgst: float
    igst: float
    tax_total: float
    additional_charges: Optional[list[dict[str, Any]]]
    additional_charges_total: float
    grand_total: float
    effective_discount_percent: float
    approval_level: ApprovalLevel
    terms: Optional[dict[str, Any]]
    notes: Optional[str]
    converted_order_id: Optional[int]
    items: list[QuotationItemOut] = []
    approvals: list[QuotationApprovalOut] = []
    created_at: datetime
    updated_at: datetime
    model_config = {"from_attributes": True}


class MarginOut(BaseModel):
    """Internal-only; never exposed to customer-role users."""
    cost_total: float
    taxable_amount: float
    gross_profit: float
    margin_percent: float
