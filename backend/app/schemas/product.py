from pydantic import BaseModel
from typing import Optional, Any
from datetime import datetime
from app.models.product import StockStatus


class CategoryBase(BaseModel):
    name: str
    slug: Optional[str] = None
    description: Optional[str] = None
    image_url: Optional[str] = None
    parent_id: Optional[int] = None
    is_active: bool = True
    sort_order: int = 0
    meta_title: Optional[str] = None
    meta_description: Optional[str] = None


class CategoryCreate(CategoryBase):
    pass


class CategoryUpdate(BaseModel):
    name: Optional[str] = None
    description: Optional[str] = None
    is_active: Optional[bool] = None


class CategoryOut(CategoryBase):
    id: int
    created_at: datetime
    model_config = {"from_attributes": True}


class BrandBase(BaseModel):
    name: str
    slug: Optional[str] = None
    logo_url: Optional[str] = None
    description: Optional[str] = None
    is_active: bool = True


class BrandCreate(BrandBase):
    pass


class BrandUpdate(BaseModel):
    name: Optional[str] = None
    description: Optional[str] = None
    is_active: Optional[bool] = None


class BrandOut(BrandBase):
    id: int
    created_at: datetime
    model_config = {"from_attributes": True}


class ProductImageOut(BaseModel):
    id: int
    url: str
    alt_text: Optional[str]
    is_primary: bool
    sort_order: int
    model_config = {"from_attributes": True}


class ProductVariantIn(BaseModel):
    name: str
    sku: Optional[str] = None
    price: float
    stock_quantity: int = 0
    attributes: Optional[dict[str, Any]] = None


class ProductVariantOut(BaseModel):
    id: int
    name: str
    sku: Optional[str]
    price: float
    stock_quantity: int
    attributes: Optional[dict]
    model_config = {"from_attributes": True}


class ProductBase(BaseModel):
    name: str
    slug: str
    sku: Optional[str] = None
    description: Optional[str] = None
    short_description: Optional[str] = None
    price: float
    sale_price: Optional[float] = None
    category_id: Optional[int] = None
    brand_id: Optional[int] = None
    stock_status: StockStatus = StockStatus.in_stock
    stock_quantity: int = 0
    is_featured: bool = False
    is_active: bool = True
    is_published: bool = False
    specifications: Optional[dict[str, Any]] = None
    tags: Optional[list[str]] = None
    warranty: Optional[str] = None
    video_url: Optional[str] = None
    weight: Optional[float] = None
    meta_title: Optional[str] = None
    meta_description: Optional[str] = None
    meta_keywords: Optional[str] = None


class ProductCreate(ProductBase):
    # Optional nested variants to create alongside the product
    variants: Optional[list[ProductVariantIn]] = None


class ProductUpdate(BaseModel):
    name: Optional[str] = None
    slug: Optional[str] = None
    sku: Optional[str] = None
    description: Optional[str] = None
    short_description: Optional[str] = None
    price: Optional[float] = None
    sale_price: Optional[float] = None
    category_id: Optional[int] = None
    brand_id: Optional[int] = None
    stock_status: Optional[StockStatus] = None
    stock_quantity: Optional[int] = None
    is_featured: Optional[bool] = None
    is_active: Optional[bool] = None
    is_published: Optional[bool] = None
    specifications: Optional[dict[str, Any]] = None
    tags: Optional[list[str]] = None
    warranty: Optional[str] = None
    video_url: Optional[str] = None
    weight: Optional[float] = None
    meta_title: Optional[str] = None
    meta_description: Optional[str] = None
    meta_keywords: Optional[str] = None
    # When provided, fully replaces the product's variants
    variants: Optional[list[ProductVariantIn]] = None


class ProductOut(ProductBase):
    id: int
    views: int
    images: list[ProductImageOut] = []
    variants: list[ProductVariantOut] = []
    category: Optional[CategoryOut] = None
    brand: Optional[BrandOut] = None
    created_at: datetime
    updated_at: datetime
    model_config = {"from_attributes": True}


class ProductListOut(BaseModel):
    id: int
    name: str
    slug: str
    sku: Optional[str] = None
    price: float
    sale_price: Optional[float]
    stock_status: StockStatus
    is_active: bool = True
    is_featured: bool
    is_published: bool = False
    views: int
    primary_image: Optional[str] = None
    category: Optional[CategoryOut] = None
    brand: Optional[BrandOut] = None
    model_config = {"from_attributes": True}
