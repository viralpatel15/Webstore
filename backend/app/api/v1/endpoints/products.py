from fastapi import APIRouter, Depends, HTTPException, Query, UploadFile, File, status
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, func, or_
from sqlalchemy.orm import selectinload
from typing import Optional

from app.core.database import get_db
from app.api.deps import get_current_user, require_admin, require_admin_or_sales
from app.models.user import User
from app.models.product import Product, Category, Brand, ProductImage, ProductVariant, StockStatus
from app.schemas.product import (
    ProductCreate, ProductUpdate, ProductOut, ProductListOut,
    CategoryCreate, CategoryOut, BrandCreate, BrandOut,
    CategoryUpdate, BrandUpdate,
)
from app.schemas.common import PaginatedResponse
from app.utils.storage import upload_file
from app.utils.slug import generate_unique_slug as _gen_slug

def _make_slug(name: str) -> str:
    return _gen_slug(name)

router = APIRouter(prefix="/products", tags=["products"])


# ── Categories ────────────────────────────────────────────────────────────────

@router.get("/categories", response_model=list[CategoryOut])
async def list_categories(db: AsyncSession = Depends(get_db)):
    result = await db.execute(select(Category).where(Category.is_active == True).order_by(Category.sort_order))
    return result.scalars().all()


@router.post("/categories", response_model=CategoryOut, status_code=201)
async def create_category(
    payload: CategoryCreate,
    db: AsyncSession = Depends(get_db),
    _: User = Depends(require_admin),
):
    slug = _make_slug(payload.name)
    cat = Category(**{**payload.model_dump(exclude={"slug"}), "slug": slug})
    db.add(cat)
    await db.flush()
    await db.refresh(cat)
    return cat


@router.patch("/categories/{category_id}", response_model=CategoryOut)
async def update_category(
    category_id: int,
    payload: CategoryUpdate,
    db: AsyncSession = Depends(get_db),
    _: User = Depends(require_admin),
):
    result = await db.execute(select(Category).where(Category.id == category_id))
    cat = result.scalar_one_or_none()
    if not cat:
        raise HTTPException(status_code=404, detail="Category not found")
    data = payload.model_dump(exclude_unset=True)
    if "name" in data and data["name"] != cat.name:
        data["slug"] = _make_slug(data["name"])
    for k, v in data.items():
        setattr(cat, k, v)
    await db.flush()
    await db.refresh(cat)
    return cat


@router.delete("/categories/{category_id}", status_code=204)
async def delete_category(
    category_id: int,
    db: AsyncSession = Depends(get_db),
    _: User = Depends(require_admin),
):
    result = await db.execute(select(Category).where(Category.id == category_id))
    cat = result.scalar_one_or_none()
    if not cat:
        raise HTTPException(status_code=404, detail="Category not found")
    cat.is_active = False
    await db.flush()


# ── Brands ────────────────────────────────────────────────────────────────────

@router.get("/brands", response_model=list[BrandOut])
async def list_brands(db: AsyncSession = Depends(get_db)):
    result = await db.execute(select(Brand).where(Brand.is_active == True))
    return result.scalars().all()


@router.post("/brands", response_model=BrandOut, status_code=201)
async def create_brand(
    payload: BrandCreate,
    db: AsyncSession = Depends(get_db),
    _: User = Depends(require_admin),
):
    slug = _make_slug(payload.name)
    brand = Brand(**{**payload.model_dump(exclude={"slug"}), "slug": slug})
    db.add(brand)
    await db.flush()
    await db.refresh(brand)
    return brand


@router.patch("/brands/{brand_id}", response_model=BrandOut)
async def update_brand(
    brand_id: int,
    payload: BrandUpdate,
    db: AsyncSession = Depends(get_db),
    _: User = Depends(require_admin),
):
    result = await db.execute(select(Brand).where(Brand.id == brand_id))
    brand = result.scalar_one_or_none()
    if not brand:
        raise HTTPException(status_code=404, detail="Brand not found")
    data = payload.model_dump(exclude_unset=True)
    if "name" in data and data["name"] != brand.name:
        data["slug"] = _make_slug(data["name"])
    for k, v in data.items():
        setattr(brand, k, v)
    await db.flush()
    await db.refresh(brand)
    return brand


@router.delete("/brands/{brand_id}", status_code=204)
async def delete_brand(
    brand_id: int,
    db: AsyncSession = Depends(get_db),
    _: User = Depends(require_admin),
):
    result = await db.execute(select(Brand).where(Brand.id == brand_id))
    brand = result.scalar_one_or_none()
    if not brand:
        raise HTTPException(status_code=404, detail="Brand not found")
    brand.is_active = False
    await db.flush()


# ── Products ──────────────────────────────────────────────────────────────────

@router.get("/all", response_model=list[ProductListOut])
async def list_all_products_for_picker(
    db: AsyncSession = Depends(get_db),
    _: User = Depends(require_admin_or_sales),
):
    """All active products (published + unpublished) for admin pickers."""
    result = await db.execute(
        select(Product)
        .options(selectinload(Product.images), selectinload(Product.category))
        .where(Product.is_active == True)
        .order_by(Product.name)
    )
    products = result.scalars().all()
    items = []
    for p in products:
        primary_image = next((img.url for img in p.images if img.is_primary), None) or (p.images[0].url if p.images else None)
        items.append(ProductListOut(
            id=p.id, name=p.name, slug=p.slug, sku=p.sku, price=p.price,
            sale_price=p.sale_price, stock_status=p.stock_status,
            is_active=p.is_active, is_featured=p.is_featured, is_published=p.is_published, views=p.views,
            primary_image=primary_image, category=p.category, brand=None,
        ))
    return items


@router.get("/admin-list", response_model=PaginatedResponse[ProductListOut])
async def list_products_admin(
    page: int = Query(1, ge=1),
    size: int = Query(20, ge=1, le=100),
    search: Optional[str] = None,
    db: AsyncSession = Depends(get_db),
    _: User = Depends(require_admin_or_sales),
):
    """Admin product list — shows ALL active products regardless of is_published."""
    query = (
        select(Product)
        .options(selectinload(Product.images), selectinload(Product.category), selectinload(Product.brand))
        .where(Product.is_active == True)
    )
    if search:
        query = query.where(or_(Product.name.ilike(f"%{search}%"), Product.sku.ilike(f"%{search}%")))
    query = query.order_by(Product.created_at.desc())

    total = (await db.execute(select(func.count()).select_from(query.subquery()))).scalar_one()
    result = await db.execute(query.offset((page - 1) * size).limit(size))
    products = result.scalars().all()
    items = []
    for p in products:
        primary_image = next((img.url for img in p.images if img.is_primary), None) or (p.images[0].url if p.images else None)
        items.append(ProductListOut(
            id=p.id, name=p.name, slug=p.slug, sku=p.sku, price=p.price,
            sale_price=p.sale_price, stock_status=p.stock_status,
            is_active=p.is_active, is_featured=p.is_featured, is_published=p.is_published, views=p.views,
            primary_image=primary_image, category=p.category, brand=p.brand,
        ))
    return PaginatedResponse(items=items, total=total, page=page, size=size, pages=-(-total // size))


@router.get("", response_model=PaginatedResponse[ProductListOut])
async def list_products(
    page: int = Query(1, ge=1),
    size: int = Query(20, ge=1, le=100),
    search: Optional[str] = None,
    category_id: Optional[int] = None,
    brand_id: Optional[int] = None,
    min_price: Optional[float] = None,
    max_price: Optional[float] = None,
    stock_status: Optional[StockStatus] = None,
    is_featured: Optional[bool] = None,
    sort_by: str = Query("created_at", pattern="^(created_at|price|views|name)$"),
    sort_order: str = Query("desc", pattern="^(asc|desc)$"),
    db: AsyncSession = Depends(get_db),
):
    query = (
        select(Product)
        .options(selectinload(Product.images), selectinload(Product.category), selectinload(Product.brand))
        .where(Product.is_active == True, Product.is_published == True)
    )

    if search:
        query = query.where(or_(Product.name.ilike(f"%{search}%"), Product.sku.ilike(f"%{search}%")))
    if category_id:
        query = query.where(Product.category_id == category_id)
    if brand_id:
        query = query.where(Product.brand_id == brand_id)
    if min_price is not None:
        query = query.where(Product.price >= min_price)
    if max_price is not None:
        query = query.where(Product.price <= max_price)
    if stock_status:
        query = query.where(Product.stock_status == stock_status)
    if is_featured is not None:
        query = query.where(Product.is_featured == is_featured)

    sort_col = getattr(Product, sort_by)
    query = query.order_by(sort_col.desc() if sort_order == "desc" else sort_col.asc())

    total_result = await db.execute(select(func.count()).select_from(query.subquery()))
    total = total_result.scalar_one()

    query = query.offset((page - 1) * size).limit(size)
    result = await db.execute(query)
    products = result.scalars().all()

    items = []
    for p in products:
        primary_image = next((img.url for img in p.images if img.is_primary), None) or (p.images[0].url if p.images else None)
        items.append(ProductListOut(
            id=p.id, name=p.name, slug=p.slug, sku=p.sku, price=p.price,
            sale_price=p.sale_price, stock_status=p.stock_status,
            is_active=p.is_active, is_featured=p.is_featured, is_published=p.is_published, views=p.views,
            primary_image=primary_image,
            category=p.category, brand=p.brand,
        ))

    return PaginatedResponse(items=items, total=total, page=page, size=size, pages=-(-total // size))


@router.get("/id/{product_id}", response_model=ProductOut)
async def get_product_by_id(
    product_id: int,
    db: AsyncSession = Depends(get_db),
    _: User = Depends(require_admin),
):
    """Fetch a single product by id with all relations (admin editing)."""
    result = await db.execute(
        select(Product)
        .options(
            selectinload(Product.images),
            selectinload(Product.variants),
            selectinload(Product.category),
            selectinload(Product.brand),
        )
        .where(Product.id == product_id)
    )
    product = result.scalar_one_or_none()
    if not product:
        raise HTTPException(status_code=404, detail="Product not found")
    return product


@router.get("/{slug}", response_model=ProductOut)
async def get_product(slug: str, db: AsyncSession = Depends(get_db)):
    result = await db.execute(
        select(Product)
        .options(
            selectinload(Product.images),
            selectinload(Product.variants),
            selectinload(Product.category),
            selectinload(Product.brand),
        )
        .where(Product.slug == slug, Product.is_active == True)
    )
    product = result.scalar_one_or_none()
    if not product:
        raise HTTPException(status_code=404, detail="Product not found")
    product.views += 1
    return product


@router.post("", response_model=ProductOut, status_code=201)
async def create_product(
    payload: ProductCreate,
    db: AsyncSession = Depends(get_db),
    _: User = Depends(require_admin),
):
    data = payload.model_dump()
    variants = data.pop("variants", None) or []
    product = Product(**data)
    product.variants = [ProductVariant(**v) for v in variants]
    db.add(product)
    await db.flush()
    await db.refresh(product)
    await db.refresh(product, ["images", "variants", "category", "brand"])
    return product


@router.post("/quick-create", response_model=ProductListOut, status_code=201)
async def quick_create_product(
    payload: ProductCreate,
    db: AsyncSession = Depends(get_db),
    _: User = Depends(require_admin),
):
    """Create a product from the quotation line-item picker with minimal fields."""
    data = payload.model_dump()
    data.pop("variants", None)
    if not data.get("slug"):
        data["slug"] = _make_slug(data["name"])
    product = Product(**data)
    db.add(product)
    await db.flush()
    await db.refresh(product)
    await db.refresh(product, ["category", "brand"])
    return ProductListOut(
        id=product.id, name=product.name, slug=product.slug, sku=product.sku,
        price=product.price, sale_price=product.sale_price,
        stock_status=product.stock_status, is_active=product.is_active,
        is_featured=product.is_featured, is_published=product.is_published, views=product.views,
        primary_image=None, category=product.category, brand=product.brand,
    )


@router.patch("/{product_id}", response_model=ProductOut)
async def update_product(
    product_id: int,
    payload: ProductUpdate,
    db: AsyncSession = Depends(get_db),
    _: User = Depends(require_admin),
):
    result = await db.execute(
        select(Product).options(selectinload(Product.variants)).where(Product.id == product_id)
    )
    product = result.scalar_one_or_none()
    if not product:
        raise HTTPException(status_code=404, detail="Product not found")

    data = payload.model_dump(exclude_unset=True)
    variants = data.pop("variants", None)

    for key, val in data.items():
        setattr(product, key, val)

    # When variants are provided, replace the full set (cascade deletes removed ones)
    if variants is not None:
        product.variants = [ProductVariant(**v) for v in variants]

    await db.flush()
    # Refresh all columns (e.g. server-side updated_at) plus relationships,
    # otherwise serializing the response triggers a lazy load outside the async context.
    await db.refresh(product)
    await db.refresh(product, ["images", "variants", "category", "brand"])
    return product


@router.delete("/{product_id}", status_code=204)
async def delete_product(
    product_id: int,
    db: AsyncSession = Depends(get_db),
    _: User = Depends(require_admin),
):
    result = await db.execute(select(Product).where(Product.id == product_id))
    product = result.scalar_one_or_none()
    if not product:
        raise HTTPException(status_code=404, detail="Product not found")
    product.is_active = False
    await db.flush()


@router.post("/{product_id}/images", status_code=201)
async def upload_product_image(
    product_id: int,
    file: UploadFile = File(...),
    is_primary: bool = False,
    db: AsyncSession = Depends(get_db),
    _: User = Depends(require_admin),
):
    result = await db.execute(select(Product).where(Product.id == product_id))
    if not result.scalar_one_or_none():
        raise HTTPException(status_code=404, detail="Product not found")

    # If this is the first image, make it primary by default
    existing = await db.execute(select(func.count()).select_from(ProductImage).where(ProductImage.product_id == product_id))
    is_first = existing.scalar_one() == 0

    if is_primary or is_first:
        # Unset any current primary
        result = await db.execute(select(ProductImage).where(ProductImage.product_id == product_id, ProductImage.is_primary == True))
        for other in result.scalars().all():
            other.is_primary = False
        is_primary = True

    url = await upload_file(file, folder=f"products/{product_id}")
    img = ProductImage(product_id=product_id, url=url, is_primary=is_primary)
    db.add(img)
    await db.flush()
    return {"url": url, "id": img.id, "is_primary": img.is_primary}


@router.patch("/{product_id}/images/{image_id}/primary", status_code=204)
async def set_primary_image(
    product_id: int,
    image_id: int,
    db: AsyncSession = Depends(get_db),
    _: User = Depends(require_admin),
):
    result = await db.execute(select(ProductImage).where(ProductImage.product_id == product_id))
    images = result.scalars().all()
    target = next((i for i in images if i.id == image_id), None)
    if not target:
        raise HTTPException(status_code=404, detail="Image not found")
    for img in images:
        img.is_primary = img.id == image_id
    await db.flush()


@router.delete("/{product_id}/images/{image_id}", status_code=204)
async def delete_product_image(
    product_id: int,
    image_id: int,
    db: AsyncSession = Depends(get_db),
    _: User = Depends(require_admin),
):
    result = await db.execute(
        select(ProductImage).where(ProductImage.id == image_id, ProductImage.product_id == product_id)
    )
    img = result.scalar_one_or_none()
    if not img:
        raise HTTPException(status_code=404, detail="Image not found")
    was_primary = img.is_primary
    await db.delete(img)
    await db.flush()

    # Promote another image to primary if we deleted the primary one
    if was_primary:
        remaining = await db.execute(
            select(ProductImage).where(ProductImage.product_id == product_id).order_by(ProductImage.sort_order, ProductImage.id)
        )
        first = remaining.scalars().first()
        if first:
            first.is_primary = True
