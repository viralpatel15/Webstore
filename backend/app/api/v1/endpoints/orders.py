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
from app.models.order import Order, OrderItem, OrderStatus, PaymentStatus, ALLOWED_TRANSITIONS
from app.models.product import Product
from app.schemas.order import (
    OrderCreate, OrderUpdate, OrderOut, OrderItemOut,
    OrderItemCreate, OrderItemUpdate,
    ConfirmOrderRequest, CancelOrderRequest,
    PaymentStatusUpdate, ShipmentUpdate,
)
from app.schemas.common import PaginatedResponse
from app.utils.number_gen import generate_order_number
from app.workers.notifications import send_order_confirmation

logger = logging.getLogger(__name__)

router = APIRouter(prefix="/orders", tags=["orders"])

STATUS_TIMESTAMPS: dict[str, str] = {
    OrderStatus.confirmed:  "confirmed_at",
    OrderStatus.packed:     "packed_at",
    OrderStatus.shipped:    "shipped_at",
    OrderStatus.delivered:  "delivered_at",
    OrderStatus.completed:  "completed_at",
    OrderStatus.cancelled:  "cancelled_at",
}

# Statuses where order content (items/prices/customer) is locked
LOCKED_STATUSES = {
    OrderStatus.confirmed, OrderStatus.processing, OrderStatus.packed,
    OrderStatus.shipped, OrderStatus.delivered, OrderStatus.completed,
    OrderStatus.cancelled, OrderStatus.refunded,
}


def _load_opts():
    return selectinload(Order.items), selectinload(Order.customer)


async def _fetch_order(db: AsyncSession, order_id: str) -> Order:
    """Fetch order by numeric ID or order_number string. Raises 404 if missing/deleted."""
    if order_id.isdigit():
        q = select(Order).options(*_load_opts()).where(
            Order.id == int(order_id), Order.deleted_at.is_(None)
        )
    else:
        q = select(Order).options(*_load_opts()).where(
            Order.order_number == order_id, Order.deleted_at.is_(None)
        )
    result = await db.execute(q)
    order = result.scalar_one_or_none()
    if not order:
        raise HTTPException(status_code=404, detail="Order not found")
    return order


def _recalculate(order: Order) -> None:
    """Recompute total from subtotal, discount, tax."""
    subtotal = sum(float(item.total_price) for item in order.items)
    order.subtotal = subtotal
    order.total = subtotal - float(order.discount or 0) + float(order.tax or 0)


# ─── Create ──────────────────────────────────────────────────────────────────

@router.post("", response_model=OrderOut, status_code=201)
async def create_order(
    payload: OrderCreate,
    request: Request,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
    idempotency_key: Optional[str] = Header(None, alias="Idempotency-Key"),
):
    if not payload.items:
        raise HTTPException(status_code=422, detail="Order must have at least one item")

    if idempotency_key:
        from app.models.audit_log import AuditLog as _AL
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
        discount=0,
        tax=0,
        amount_paid=0,
        refund_amount=0,
    )
    db.add(order)
    await db.flush()

    subtotal = 0.0
    for item_data in payload.items:
        result = await db.execute(select(Product).where(Product.id == item_data.product_id))
        product = result.scalar_one_or_none()
        if not product:
            raise HTTPException(status_code=404, detail=f"Product {item_data.product_id} not found")

        unit_price = float(product.sale_price or product.price)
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

    await log_action(
        db, user_id=current_user.id, action="order.created", entity_type="order",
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
        logger.warning("Celery unavailable — order confirmation email skipped for %s", order.order_number)

    result = await db.execute(select(Order).options(*_load_opts()).where(Order.id == order.id))
    return result.scalar_one()


# ─── List ────────────────────────────────────────────────────────────────────

@router.get("", response_model=PaginatedResponse[OrderOut])
async def list_orders(
    page: int = Query(1, ge=1),
    size: int = Query(20, ge=1, le=100),
    status: Optional[OrderStatus] = None,
    payment_status: Optional[PaymentStatus] = None,
    assigned_to: Optional[int] = None,
    customer_id: Optional[int] = None,
    search: Optional[str] = None,
    date_from: Optional[datetime] = None,
    date_to: Optional[datetime] = None,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    query = select(Order).options(*_load_opts()).where(Order.deleted_at.is_(None))
    query = await apply_owner_scope(query, Order, current_user, db)
    if status:
        query = query.where(Order.status == status)
    if payment_status:
        query = query.where(Order.payment_status == payment_status)
    if assigned_to:
        query = query.where(Order.assigned_to == assigned_to)
    if customer_id:
        query = query.where(Order.customer_id == customer_id)
    if search:
        query = query.where(Order.order_number.ilike(f"%{search}%"))
    if date_from:
        query = query.where(Order.created_at >= date_from)
    if date_to:
        query = query.where(Order.created_at <= date_to)
    query = query.order_by(Order.created_at.desc())

    total = (await db.execute(select(func.count()).select_from(query.subquery()))).scalar_one()
    result = await db.execute(query.offset((page - 1) * size).limit(size))
    return PaginatedResponse(
        items=result.scalars().all(), total=total, page=page, size=size, pages=-(-total // size)
    )


# ─── Get One ─────────────────────────────────────────────────────────────────

@router.get("/{order_id}", response_model=OrderOut)
async def get_order(
    order_id: str,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    order = await _fetch_order(db, order_id)
    if current_user.role == UserRole.customer and order.customer_id != current_user.id:
        raise HTTPException(status_code=403, detail="Access denied")
    return order


# ─── Update (draft/pending only for content; post-confirm for logistics) ─────

@router.patch("/{order_id}", response_model=OrderOut)
async def update_order(
    order_id: str,
    payload: OrderUpdate,
    request: Request,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_admin_or_sales),
):
    order = await _fetch_order(db, order_id)
    now = datetime.now(timezone.utc)

    # Status transition validation
    if payload.status and payload.status != order.status:
        allowed = ALLOWED_TRANSITIONS.get(order.status, set())
        if payload.status not in allowed:
            raise HTTPException(
                status_code=422,
                detail=f"Cannot transition from '{order.status}' to '{payload.status}'. "
                       f"Allowed: {sorted(allowed) or 'none'}",
            )

    is_locked = order.status in LOCKED_STATUSES

    # Fields allowed only on pending orders
    if is_locked:
        restricted = {k for k, v in {
            "shipping_address": payload.shipping_address,
            "billing_address": payload.billing_address,
            "notes": payload.notes,
            "requires_installation": payload.requires_installation,
            "preferred_delivery_date": payload.preferred_delivery_date,
            "discount": payload.discount,
            "tax": payload.tax,
        }.items() if v is not None}
        if restricted:
            raise HTTPException(
                status_code=422,
                detail=f"Cannot edit {restricted} on a {order.status} order. "
                       "Use internal_notes, shipment, or payment endpoints instead.",
            )

    changes: dict = {}

    # Apply editable fields
    editable_fields = [
        "shipping_address", "billing_address", "notes", "internal_notes",
        "requires_installation", "preferred_delivery_date", "assigned_to",
        "tracking_number", "courier_company", "shipping_date", "expected_delivery_date",
    ]
    if not is_locked:
        editable_fields += ["discount", "tax"]

    for field in editable_fields:
        val = getattr(payload, field, None)
        if val is not None:
            old = getattr(order, field)
            if old != val:
                changes[field] = {"from": str(old), "to": str(val)}
                setattr(order, field, val)

    # Recalculate if discount or tax changed
    if "discount" in changes or "tax" in changes:
        _recalculate(order)

    # Status transition
    if payload.status and payload.status != order.status:
        changes["status"] = {"from": order.status, "to": payload.status}
        old_status = order.status
        order.status = payload.status
        ts_field = STATUS_TIMESTAMPS.get(payload.status)
        if ts_field:
            setattr(order, ts_field, now)
        if payload.status == OrderStatus.cancelled:
            order.cancelled_by = current_user.id

    order.version_no = (order.version_no or 1) + 1
    await db.flush()

    if changes:
        await log_action(
            db, user_id=current_user.id, action="order.updated", entity_type="order",
            entity_id=order.id,
            detail={"order_number": order.order_number, "changes": changes},
            ip_address=request.client.host if request.client else None,
        )

    result = await db.execute(select(Order).options(*_load_opts()).where(Order.id == order.id))
    return result.scalar_one()


# ─── Confirm ─────────────────────────────────────────────────────────────────

@router.post("/{order_id}/confirm", response_model=OrderOut)
async def confirm_order(
    order_id: str,
    request: Request,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_admin_or_sales),
):
    order = await _fetch_order(db, order_id)

    if order.status != OrderStatus.pending:
        raise HTTPException(
            status_code=422,
            detail=f"Only pending orders can be confirmed. Current status: {order.status}",
        )
    if not order.items:
        raise HTTPException(status_code=422, detail="Cannot confirm an order with no items")
    if not order.customer_id:
        raise HTTPException(status_code=422, detail="Order has no customer — cannot confirm")

    # Stock validation
    insufficient = []
    for item in order.items:
        product_result = await db.execute(select(Product).where(Product.id == item.product_id))
        product = product_result.scalar_one_or_none()
        if product and product.stock_quantity is not None and product.stock_quantity < item.quantity:
            insufficient.append(
                f"{item.product_snapshot.get('name', f'Product #{item.product_id}')} "
                f"(requested {item.quantity}, available {product.stock_quantity})"
            )

    if insufficient:
        raise HTTPException(
            status_code=422,
            detail=f"Insufficient stock for: {'; '.join(insufficient)}",
        )

    now = datetime.now(timezone.utc)
    order.status = OrderStatus.confirmed
    order.confirmed_at = now
    order.confirmed_by = current_user.id
    order.version_no = (order.version_no or 1) + 1
    await db.flush()

    await log_action(
        db, user_id=current_user.id, action="order.confirmed", entity_type="order",
        entity_id=order.id,
        detail={"order_number": order.order_number, "confirmed_by": current_user.id},
        ip_address=request.client.host if request.client else None,
    )

    result = await db.execute(select(Order).options(*_load_opts()).where(Order.id == order.id))
    return result.scalar_one()


# ─── Cancel ──────────────────────────────────────────────────────────────────

@router.post("/{order_id}/cancel", response_model=OrderOut)
async def cancel_order(
    order_id: str,
    payload: CancelOrderRequest,
    request: Request,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_admin_or_sales),
):
    order = await _fetch_order(db, order_id)

    cancellable = ALLOWED_TRANSITIONS.get(order.status, set())
    if "cancelled" not in cancellable:
        raise HTTPException(
            status_code=422,
            detail=f"Cannot cancel a {order.status} order",
        )

    now = datetime.now(timezone.utc)
    order.status = OrderStatus.cancelled
    order.cancelled_at = now
    order.cancelled_by = current_user.id
    order.cancellation_reason = payload.reason
    order.version_no = (order.version_no or 1) + 1
    await db.flush()

    await log_action(
        db, user_id=current_user.id, action="order.cancelled", entity_type="order",
        entity_id=order.id,
        detail={
            "order_number": order.order_number,
            "reason": payload.reason,
            "cancelled_by": current_user.id,
        },
        ip_address=request.client.host if request.client else None,
    )

    result = await db.execute(select(Order).options(*_load_opts()).where(Order.id == order.id))
    return result.scalar_one()


# ─── Payment Status ───────────────────────────────────────────────────────────

@router.post("/{order_id}/payment-status", response_model=OrderOut)
async def update_payment_status(
    order_id: str,
    payload: PaymentStatusUpdate,
    request: Request,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_admin_or_sales),
):
    order = await _fetch_order(db, order_id)

    # Cancelled orders can only move to refunded payment status
    if order.status == OrderStatus.cancelled and payload.payment_status not in (
        PaymentStatus.refunded, PaymentStatus.partially_refunded
    ):
        raise HTTPException(
            status_code=422,
            detail="Cancelled orders can only have refunded payment status",
        )

    old_payment_status = order.payment_status
    order.payment_status = payload.payment_status

    # Persist payment details when paying
    if payload.payment_status in (PaymentStatus.paid, PaymentStatus.partially_paid):
        if payload.payment_method:
            order.payment_method = payload.payment_method
        if payload.payment_reference:
            order.payment_reference = payload.payment_reference
        if payload.payment_date:
            order.payment_date = payload.payment_date
        if payload.transaction_id:
            order.transaction_id = payload.transaction_id
        if payload.amount_paid is not None:
            order.amount_paid = payload.amount_paid

    # Persist refund details
    if payload.payment_status in (PaymentStatus.refunded, PaymentStatus.partially_refunded):
        if payload.refund_amount is not None:
            order.refund_amount = payload.refund_amount
        if payload.refund_date:
            order.refund_date = payload.refund_date
        if payload.refund_reference:
            order.refund_reference = payload.refund_reference

    order.version_no = (order.version_no or 1) + 1
    await db.flush()

    await log_action(
        db, user_id=current_user.id, action="order.payment_status_updated", entity_type="order",
        entity_id=order.id,
        detail={
            "order_number": order.order_number,
            "from": old_payment_status,
            "to": payload.payment_status,
            "changed_by": current_user.id,
            **({"note": payload.note} if payload.note else {}),
            **({"payment_method": payload.payment_method} if payload.payment_method else {}),
            **({"transaction_id": payload.transaction_id} if payload.transaction_id else {}),
            **({"amount_paid": float(payload.amount_paid)} if payload.amount_paid is not None else {}),
        },
        ip_address=request.client.host if request.client else None,
    )

    result = await db.execute(select(Order).options(*_load_opts()).where(Order.id == order.id))
    return result.scalar_one()


# ─── Shipment Update ─────────────────────────────────────────────────────────

@router.patch("/{order_id}/shipment", response_model=OrderOut)
async def update_shipment(
    order_id: str,
    payload: ShipmentUpdate,
    request: Request,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_admin_or_sales),
):
    order = await _fetch_order(db, order_id)

    if order.status in (OrderStatus.pending, OrderStatus.cancelled):
        raise HTTPException(
            status_code=422,
            detail="Shipment details can only be added after order confirmation",
        )

    changes: dict = {}
    for field in ["tracking_number", "courier_company", "shipping_date", "expected_delivery_date"]:
        val = getattr(payload, field)
        if val is not None and val != getattr(order, field):
            changes[field] = {"from": str(getattr(order, field)), "to": str(val)}
            setattr(order, field, val)

    order.version_no = (order.version_no or 1) + 1
    await db.flush()

    if changes:
        await log_action(
            db, user_id=current_user.id, action="order.shipment_updated", entity_type="order",
            entity_id=order.id,
            detail={"order_number": order.order_number, "changes": changes},
            ip_address=request.client.host if request.client else None,
        )

    result = await db.execute(select(Order).options(*_load_opts()).where(Order.id == order.id))
    return result.scalar_one()


# ─── Order History (Audit Trail) ─────────────────────────────────────────────

@router.get("/{order_id}/history")
async def get_order_history(
    order_id: str,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_admin_or_sales),
):
    from app.models.audit_log import AuditLog
    from app.models.user import User as UserModel
    from sqlalchemy.orm import aliased

    order = await _fetch_order(db, order_id)

    UserAlias = aliased(UserModel)
    result = await db.execute(
        select(AuditLog, UserAlias.full_name.label("user_name"))
        .outerjoin(UserAlias, AuditLog.user_id == UserAlias.id)
        .where(AuditLog.entity_type == "order", AuditLog.entity_id == order.id)
        .order_by(AuditLog.created_at.asc())
    )
    rows = result.all()

    return [
        {
            "id": row.AuditLog.id,
            "action": row.AuditLog.action,
            "detail": row.AuditLog.detail,
            "user_name": row.user_name or "System",
            "created_at": row.AuditLog.created_at.isoformat() if row.AuditLog.created_at else None,
        }
        for row in rows
    ]


# ─── Soft Delete ─────────────────────────────────────────────────────────────

@router.delete("/{order_id}", status_code=204)
async def delete_order(
    order_id: str,
    request: Request,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_admin),
):
    order = await _fetch_order(db, order_id)

    if order.status not in (OrderStatus.pending,):
        raise HTTPException(
            status_code=422,
            detail=f"Only pending orders can be deleted. Status: {order.status}",
        )

    order.deleted_at = datetime.now(timezone.utc)
    await db.flush()

    await log_action(
        db, user_id=current_user.id, action="order.deleted", entity_type="order",
        entity_id=order.id,
        detail={"order_number": order.order_number},
        ip_address=request.client.host if request.client else None,
    )


# ─── Bulk Status Update ───────────────────────────────────────────────────────

@router.post("/bulk/status", response_model=dict)
async def bulk_update_order_status(
    payload: dict,
    request: Request,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_admin_or_sales),
):
    order_ids: list[int] = payload.get("order_ids", [])
    new_status: str = payload.get("status", "")

    if not order_ids or not new_status:
        raise HTTPException(status_code=422, detail="order_ids and status required")
    if len(order_ids) > 100:
        raise HTTPException(status_code=422, detail="Max 100 orders per bulk update")

    now = datetime.now(timezone.utc)
    result = await db.execute(
        select(Order).where(Order.id.in_(order_ids), Order.deleted_at.is_(None))
    )
    orders = result.scalars().all()

    updated, skipped = 0, 0
    for order in orders:
        allowed = ALLOWED_TRANSITIONS.get(order.status, set())
        if new_status not in allowed:
            skipped += 1
            continue
        order.status = new_status
        ts_field = STATUS_TIMESTAMPS.get(new_status)
        if ts_field:
            setattr(order, ts_field, now)
        order.version_no = (order.version_no or 1) + 1
        updated += 1

    await db.flush()

    await log_action(
        db, user_id=current_user.id, action="order.bulk_status_update", entity_type="order",
        entity_id=0,
        detail={"ids": order_ids, "status": new_status, "updated": updated, "skipped": skipped},
        ip_address=request.client.host if request.client else None,
    )

    return {"updated": updated, "skipped": skipped}


# ─── Item Management (pending orders only) ────────────────────────────────────

def _assert_pending(order: Order) -> None:
    if order.status != OrderStatus.pending:
        raise HTTPException(
            status_code=422,
            detail=f"Items can only be edited on pending orders. Current status: {order.status}",
        )


@router.patch("/{order_id}/items/{item_id}", response_model=OrderOut)
async def update_order_item(
    order_id: str,
    item_id: int,
    payload: OrderItemUpdate,
    request: Request,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_admin_or_sales),
):
    order = await _fetch_order(db, order_id)
    _assert_pending(order)

    item_result = await db.execute(
        select(OrderItem).where(OrderItem.id == item_id, OrderItem.order_id == order.id)
    )
    item = item_result.scalar_one_or_none()
    if not item:
        raise HTTPException(status_code=404, detail="Item not found on this order")

    old_qty   = int(item.quantity)
    old_price = float(item.unit_price)

    if payload.quantity is not None:
        if payload.quantity <= 0:
            raise HTTPException(status_code=422, detail="Quantity must be at least 1")
        item.quantity = payload.quantity

    if payload.unit_price is not None:
        if payload.unit_price < 0:
            raise HTTPException(status_code=422, detail="Unit price cannot be negative")
        item.unit_price = payload.unit_price

    item.total_price = float(item.unit_price) * int(item.quantity)
    _recalculate(order)
    order.version_no = (order.version_no or 1) + 1
    await db.flush()

    await log_action(
        db, user_id=current_user.id, action="order.item_updated", entity_type="order",
        entity_id=order.id,
        detail={
            "order_number": order.order_number,
            "item_id": item_id,
            "changes": {
                **({"quantity": {"from": old_qty, "to": int(item.quantity)}} if payload.quantity and payload.quantity != old_qty else {}),
                **({"unit_price": {"from": old_price, "to": float(item.unit_price)}} if payload.unit_price and payload.unit_price != old_price else {}),
            },
        },
        ip_address=request.client.host if request.client else None,
    )

    result = await db.execute(select(Order).options(*_load_opts()).where(Order.id == order.id))
    return result.scalar_one()


@router.delete("/{order_id}/items/{item_id}", response_model=OrderOut)
async def remove_order_item(
    order_id: str,
    item_id: int,
    request: Request,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_admin_or_sales),
):
    order = await _fetch_order(db, order_id)
    _assert_pending(order)

    item_result = await db.execute(
        select(OrderItem).where(OrderItem.id == item_id, OrderItem.order_id == order.id)
    )
    item = item_result.scalar_one_or_none()
    if not item:
        raise HTTPException(status_code=404, detail="Item not found on this order")

    name = item.product_snapshot.get("name", f"Product #{item.product_id}") if item.product_snapshot else f"Product #{item.product_id}"
    await db.delete(item)
    await db.flush()

    # Re-fetch items after delete to recalculate
    items_result = await db.execute(select(OrderItem).where(OrderItem.order_id == order.id))
    order.items = list(items_result.scalars().all())
    _recalculate(order)
    order.version_no = (order.version_no or 1) + 1
    await db.flush()

    await log_action(
        db, user_id=current_user.id, action="order.item_removed", entity_type="order",
        entity_id=order.id,
        detail={"order_number": order.order_number, "removed_item": name},
        ip_address=request.client.host if request.client else None,
    )

    result = await db.execute(select(Order).options(*_load_opts()).where(Order.id == order.id))
    return result.scalar_one()


@router.post("/{order_id}/items", response_model=OrderOut, status_code=201)
async def add_order_item(
    order_id: str,
    payload: OrderItemCreate,
    request: Request,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_admin_or_sales),
):
    order = await _fetch_order(db, order_id)
    _assert_pending(order)

    # Check for duplicate product (merge qty instead of adding another row)
    existing_result = await db.execute(
        select(OrderItem).where(
            OrderItem.order_id == order.id,
            OrderItem.product_id == payload.product_id,
            OrderItem.variant_id == payload.variant_id,
        )
    )
    existing = existing_result.scalar_one_or_none()

    product_result = await db.execute(select(Product).where(Product.id == payload.product_id))
    product = product_result.scalar_one_or_none()
    if not product:
        raise HTTPException(status_code=404, detail=f"Product {payload.product_id} not found")

    unit_price = float(product.sale_price or product.price)

    if existing:
        existing.quantity = int(existing.quantity) + payload.quantity
        existing.total_price = unit_price * int(existing.quantity)
        name = product.name
    else:
        new_item = OrderItem(
            order_id=order.id,
            product_id=product.id,
            variant_id=payload.variant_id,
            quantity=payload.quantity,
            unit_price=unit_price,
            total_price=unit_price * payload.quantity,
            product_snapshot={"name": product.name, "sku": product.sku, "price": unit_price},
        )
        db.add(new_item)
        name = product.name

    await db.flush()

    # Recalculate after flush so new item is included
    items_result = await db.execute(select(OrderItem).where(OrderItem.order_id == order.id))
    order.items = list(items_result.scalars().all())
    _recalculate(order)
    order.version_no = (order.version_no or 1) + 1
    await db.flush()

    await log_action(
        db, user_id=current_user.id, action="order.item_added", entity_type="order",
        entity_id=order.id,
        detail={"order_number": order.order_number, "product": name, "qty": payload.quantity},
        ip_address=request.client.host if request.client else None,
    )

    result = await db.execute(select(Order).options(*_load_opts()).where(Order.id == order.id))
    return result.scalar_one()
