import logging
from fastapi import APIRouter, Depends, HTTPException, Query, Request, Header
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, func
from sqlalchemy.orm import selectinload
from typing import Optional
from datetime import datetime, timezone

from app.core.database import get_db
from app.api.deps import get_current_user, require_admin, require_admin_or_sales
from app.utils.scope import apply_owner_scope
from app.utils.audit import log_action
from app.models.user import User, UserRole
from app.models.order import Order, OrderItem, OrderStatus
from app.models.product import Product
from app.schemas.order import OrderCreate, OrderUpdate, OrderOut
from app.schemas.common import PaginatedResponse
from app.utils.number_gen import generate_order_number
from app.workers.notifications import send_order_confirmation

logger = logging.getLogger(__name__)

router = APIRouter(prefix="/orders", tags=["orders"])

# Status timestamp fields — set automatically when status transitions
STATUS_TIMESTAMPS: dict[str, str] = {
    OrderStatus.confirmed: "confirmed_at",
    OrderStatus.shipped: "shipped_at",
    OrderStatus.delivered: "delivered_at",
    OrderStatus.cancelled: "cancelled_at",
}


def _load_opts():
    return selectinload(Order.items), selectinload(Order.customer)


@router.post("", response_model=OrderOut, status_code=201)
async def create_order(
    payload: OrderCreate,
    request: Request,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
    idempotency_key: Optional[str] = Header(None, alias="Idempotency-Key"),
):
    # Idempotency — look up a previous order created with the same key by this user
    if idempotency_key:
        from app.models.audit_log import AuditLog as _AL
        from sqlalchemy import cast, String as _Str
        idem_result = await db.execute(
            select(_AL.entity_id).where(
                _AL.user_id == current_user.id,
                _AL.action == "order.created",
                _AL.detail["idempotency_key"].as_string() == idempotency_key,
            ).limit(1)
        )
        existing_id = idem_result.scalar_one_or_none()
        if existing_id:
            existing = (await db.execute(
                select(Order).options(*_load_opts()).where(Order.id == existing_id)
            )).scalar_one_or_none()
            if existing:
                return existing

    # Admin/sales can create on behalf of any customer by passing customer_id
    effective_customer_id = (
        payload.customer_id
        if payload.customer_id and current_user.role != UserRole.customer
        else current_user.id
    )

    order = Order(
        order_number=generate_order_number(),
        customer_id=effective_customer_id,
        shipping_address=payload.shipping_address,
        billing_address=payload.billing_address,
        notes=payload.notes,
        requires_installation=payload.requires_installation,
        preferred_delivery_date=payload.preferred_delivery_date,
    )
    db.add(order)
    await db.flush()

    subtotal = 0.0
    for item_data in payload.items:
        result = await db.execute(select(Product).where(Product.id == item_data.product_id))
        product = result.scalar_one_or_none()
        if not product:
            raise HTTPException(status_code=404, detail=f"Product {item_data.product_id} not found")

        unit_price = product.sale_price or product.price
        total_price = unit_price * item_data.quantity
        subtotal += total_price

        item = OrderItem(
            order_id=order.id,
            product_id=product.id,
            variant_id=item_data.variant_id,
            quantity=item_data.quantity,
            unit_price=unit_price,
            total_price=total_price,
            product_snapshot={"name": product.name, "sku": product.sku, "price": unit_price},
        )
        db.add(item)

    order.subtotal = subtotal
    order.total = subtotal
    await db.flush()
    await db.refresh(order, ["items", "customer"])

    await log_action(
        db,
        user_id=current_user.id,
        action="order.created",
        entity_type="order",
        entity_id=order.id,
        detail={
            "order_number": order.order_number,
            "grand_total": float(order.total or 0),
            **({"idempotency_key": idempotency_key} if idempotency_key else {}),
        },
        ip_address=request.client.host if request.client else None,
    )

    try:
        send_order_confirmation.delay(order.id, current_user.email)
    except Exception:
        logger.warning("Celery not available — order confirmation email skipped for order %s", order.id)
    return order


@router.get("", response_model=PaginatedResponse[OrderOut])
async def list_orders(
    page: int = Query(1, ge=1),
    size: int = Query(20, ge=1, le=100),
    status: Optional[OrderStatus] = None,
    payment_status: Optional[str] = None,
    assigned_to: Optional[int] = None,
    customer_id: Optional[int] = None,
    search: Optional[str] = None,
    date_from: Optional[datetime] = None,
    date_to: Optional[datetime] = None,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    from sqlalchemy import or_
    query = select(Order).options(*_load_opts()).where(Order.deleted_at.is_(None))

    if current_user.role == UserRole.customer:
        query = query.where(Order.customer_id == current_user.id)
    else:
        query = await apply_owner_scope(query, Order, current_user, db)

    if status:
        query = query.where(Order.status == status)
    if payment_status:
        query = query.where(Order.payment_status == payment_status)
    if assigned_to:
        query = query.where(Order.assigned_to == assigned_to)
    if customer_id and current_user.role != UserRole.customer:
        query = query.where(Order.customer_id == customer_id)
    if search:
        query = query.where(Order.order_number.ilike(f"%{search}%"))
    if date_from:
        query = query.where(Order.created_at >= date_from)
    if date_to:
        query = query.where(Order.created_at <= date_to)

    query = query.order_by(Order.created_at.desc())

    total_result = await db.execute(select(func.count()).select_from(query.subquery()))
    total = total_result.scalar_one()

    result = await db.execute(query.offset((page - 1) * size).limit(size))
    return PaginatedResponse(items=result.scalars().all(), total=total, page=page, size=size, pages=-(-total // size))


@router.get("/{order_id_or_number}", response_model=OrderOut)
async def get_order(
    order_id_or_number: str,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    if order_id_or_number.isdigit():
        cond = Order.id == int(order_id_or_number)
    else:
        cond = Order.order_number == order_id_or_number

    result = await db.execute(select(Order).options(*_load_opts()).where(cond, Order.deleted_at.is_(None)))
    order = result.scalar_one_or_none()
    if not order:
        raise HTTPException(status_code=404, detail="Order not found")
    if current_user.role == UserRole.customer and order.customer_id != current_user.id:
        raise HTTPException(status_code=403, detail="Access denied")
    return order


@router.patch("/{order_id}", response_model=OrderOut)
async def update_order(
    order_id: int,
    payload: OrderUpdate,
    request: Request,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_admin_or_sales),
):
    result = await db.execute(
        select(Order).options(*_load_opts()).where(Order.id == order_id, Order.deleted_at.is_(None))
    )
    order = result.scalar_one_or_none()
    if not order:
        raise HTTPException(status_code=404, detail="Order not found")

    # Optimistic locking — prevent silent overwrites when two users edit concurrently
    if hasattr(payload, "version_no") and payload.version_no is not None:
        if payload.version_no != order.version_no:
            raise HTTPException(
                status_code=409,
                detail=f"Conflict: record was modified by another user (expected version {payload.version_no}, current {order.version_no})",
            )

    update_data = payload.model_dump(exclude_unset=True)
    update_data.pop("version_no", None)

    # Auto-stamp timeline timestamps on status change
    new_status = update_data.get("status")
    if new_status and new_status in STATUS_TIMESTAMPS:
        ts_field = STATUS_TIMESTAMPS[new_status]
        if getattr(order, ts_field) is None:
            update_data[ts_field] = datetime.now(timezone.utc)

    old_status = order.status.value if order.status else None
    for key, val in update_data.items():
        setattr(order, key, val)

    await db.flush()
    await db.refresh(order)

    order.version_no = (order.version_no or 1) + 1
    await db.flush()
    await db.refresh(order)

    await log_action(
        db,
        user_id=current_user.id,
        action="order.updated",
        entity_type="order",
        entity_id=order.id,
        detail={"changes": update_data, "old_status": old_status},
        ip_address=request.client.host if request.client else None,
    )

    return order


@router.delete("/{order_id}", status_code=204)
async def delete_order(
    order_id: int,
    request: Request,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_admin),
):
    """Soft-delete an order. Data is retained; deleted_at is set."""
    result = await db.execute(select(Order).where(Order.id == order_id, Order.deleted_at.is_(None)))
    order = result.scalar_one_or_none()
    if not order:
        raise HTTPException(status_code=404, detail="Order not found")
    order.deleted_at = datetime.now(timezone.utc)
    await db.flush()
    await log_action(
        db, user_id=current_user.id, action="order.deleted", entity_type="order",
        entity_id=order_id, detail={"order_number": order.order_number},
        ip_address=request.client.host if request.client else None,
    )


# ── Bulk Operations ────────────────────────────────────────────────────────────

from pydantic import BaseModel as _BaseModel
from typing import List as _List


class BulkStatusUpdate(_BaseModel):
    order_ids: _List[int]
    status: OrderStatus


@router.post("/bulk/status", status_code=200)
async def bulk_update_order_status(
    payload: BulkStatusUpdate,
    request: Request,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_admin_or_sales),
):
    """Update status on multiple orders at once."""
    if not payload.order_ids:
        raise HTTPException(status_code=400, detail="order_ids must not be empty")
    if len(payload.order_ids) > 100:
        raise HTTPException(status_code=400, detail="Maximum 100 orders per bulk operation")

    result = await db.execute(
        select(Order).where(Order.id.in_(payload.order_ids), Order.deleted_at.is_(None))
    )
    orders = result.scalars().all()

    ts_field = STATUS_TIMESTAMPS.get(payload.status)
    updated_ids = []
    for order in orders:
        order.status = payload.status
        order.version_no = (order.version_no or 1) + 1
        if ts_field and getattr(order, ts_field) is None:
            setattr(order, ts_field, datetime.now(timezone.utc))
        updated_ids.append(order.id)

    await db.flush()
    await log_action(
        db, user_id=current_user.id, action="order.bulk_status_update", entity_type="order",
        entity_id=None, detail={"ids": updated_ids, "status": payload.status.value},
        ip_address=request.client.host if request.client else None,
    )
    return {"updated": len(updated_ids), "skipped": len(payload.order_ids) - len(updated_ids)}
