"""Invoice management: create, list, get, generate PDF, record payments."""
from __future__ import annotations

from typing import Optional
from datetime import datetime, timezone
from fastapi import APIRouter, Depends, HTTPException, Query
from fastapi.responses import Response
from pydantic import BaseModel
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, func

from app.core.database import get_db
from app.api.deps import require_admin_or_sales, get_current_user
from app.models.user import User, UserRole
from app.models.order import Order
from app.models.quotation import Quotation
from app.models.invoice import Invoice, InvoiceStatus, PaymentRecord
from app.utils.company import get_company_dict
from app.utils.audit import log_action

router = APIRouter(prefix="/invoices", tags=["invoices"])


# ── Schemas ───────────────────────────────────────────────────────────────────

class InvoiceCreate(BaseModel):
    order_id: Optional[int] = None
    quotation_id: Optional[int] = None
    customer_id: int
    due_date: Optional[datetime] = None
    billing_name: Optional[str] = None
    billing_address: Optional[str] = None
    billing_gst: Optional[str] = None
    place_of_supply: Optional[str] = None
    is_interstate: bool = False
    items: list          # snapshot of line items
    subtotal: float
    discount_total: float = 0.0
    taxable_amount: float
    cgst: float = 0.0
    sgst: float = 0.0
    igst: float = 0.0
    tax_total: float
    grand_total: float
    notes: Optional[str] = None
    terms: Optional[dict] = None


class PaymentIn(BaseModel):
    amount: float
    payment_mode: str = "bank_transfer"
    reference_number: Optional[str] = None
    payment_date: Optional[datetime] = None
    remarks: Optional[str] = None


async def _next_invoice_seq(db: AsyncSession, year: int, prefix: str) -> int:
    like_pat = f"{prefix}-{year}-%"
    result = await db.execute(
        select(func.count(Invoice.id)).where(Invoice.invoice_number.like(like_pat))
    )
    return (result.scalar_one() or 0) + 1


# ── Endpoints ─────────────────────────────────────────────────────────────────

@router.post("", status_code=201)
async def create_invoice(
    payload: InvoiceCreate,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_admin_or_sales),
):
    co = await get_company_dict(db)
    prefix = co.get("invoice_prefix", "INV")
    year = datetime.now().year
    seq = await _next_invoice_seq(db, year, prefix)
    invoice_number = f"{prefix}-{year}-{seq:04d}"

    invoice = Invoice(
        invoice_number=invoice_number,
        order_id=payload.order_id,
        quotation_id=payload.quotation_id,
        customer_id=payload.customer_id,
        status=InvoiceStatus.issued,
        due_date=payload.due_date,
        billing_name=payload.billing_name,
        billing_address=payload.billing_address,
        billing_gst=payload.billing_gst,
        place_of_supply=payload.place_of_supply,
        is_interstate=payload.is_interstate,
        items=payload.items,
        subtotal=payload.subtotal,
        discount_total=payload.discount_total,
        taxable_amount=payload.taxable_amount,
        cgst=payload.cgst,
        sgst=payload.sgst,
        igst=payload.igst,
        tax_total=payload.tax_total,
        grand_total=payload.grand_total,
        notes=payload.notes,
        terms=payload.terms,
        created_by=current_user.id,
    )
    db.add(invoice)
    await db.flush()
    await log_action(db, user_id=current_user.id, action="invoice.created", entity_type="invoice", entity_id=invoice.id, detail={"invoice_number": invoice_number, "grand_total": payload.grand_total})
    await db.refresh(invoice)
    return invoice


@router.post("/from-order/{order_id}", status_code=201)
async def create_invoice_from_order(
    order_id: int,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_admin_or_sales),
):
    """Auto-generate an invoice from a confirmed order."""
    order = (await db.execute(select(Order).where(Order.id == order_id))).scalar_one_or_none()
    if not order:
        raise HTTPException(status_code=404, detail="Order not found")

    existing = (await db.execute(
        select(Invoice).where(Invoice.order_id == order_id, Invoice.status != InvoiceStatus.cancelled)
    )).scalar_one_or_none()
    if existing:
        raise HTTPException(status_code=409, detail=f"Invoice {existing.invoice_number} already exists for this order")

    customer = (await db.execute(select(User).where(User.id == order.customer_id))).scalar_one_or_none()
    co = await get_company_dict(db)
    prefix = co.get("invoice_prefix", "INV")
    year = datetime.now().year
    seq = await _next_invoice_seq(db, year, prefix)
    invoice_number = f"{prefix}-{year}-{seq:04d}"

    # Build items from order items
    from app.models.order import OrderItem
    order_items_result = await db.execute(select(OrderItem).where(OrderItem.order_id == order_id))
    order_items = order_items_result.scalars().all()
    items_snapshot = [
        {
            "product_name": it.product_snapshot.get("name", "") if it.product_snapshot else "",
            "quantity": it.quantity,
            "unit": "nos",
            "rate": float(it.unit_price),
            "discount_percent": 0.0,
            "tax_percent": 18.0,
            "line_total": float(it.total_price),
        }
        for it in order_items
    ]

    invoice = Invoice(
        invoice_number=invoice_number,
        order_id=order_id,
        customer_id=order.customer_id,
        status=InvoiceStatus.issued,
        billing_name=customer.full_name if customer else None,
        billing_address=customer.address if customer else None,
        billing_gst=customer.gst_number if customer else None,
        items=items_snapshot,
        subtotal=float(order.subtotal or order.total),
        discount_total=float(order.discount or 0),
        taxable_amount=float(order.subtotal or order.total),
        tax_total=float(order.tax or 0),
        grand_total=float(order.total),
        created_by=current_user.id,
    )
    db.add(invoice)
    await db.flush()
    await log_action(db, user_id=current_user.id, action="invoice.created", entity_type="invoice", entity_id=invoice.id, detail={"invoice_number": invoice_number, "order_id": order_id})
    await db.refresh(invoice)
    return invoice


@router.get("")
async def list_invoices(
    page: int = Query(1, ge=1),
    size: int = Query(20, ge=1, le=100),
    customer_id: Optional[int] = None,
    status: Optional[InvoiceStatus] = None,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    query = select(Invoice).where(Invoice.deleted_at.is_(None))
    if current_user.role == UserRole.customer:
        query = query.where(Invoice.customer_id == current_user.id)
    if customer_id:
        query = query.where(Invoice.customer_id == customer_id)
    if status:
        query = query.where(Invoice.status == status)
    query = query.order_by(Invoice.created_at.desc())
    total = (await db.execute(select(func.count()).select_from(query.subquery()))).scalar_one()
    result = await db.execute(query.offset((page - 1) * size).limit(size))
    return {"items": result.scalars().all(), "total": total, "page": page, "size": size}


@router.get("/{invoice_id}")
async def get_invoice(
    invoice_id: int,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    inv = (await db.execute(select(Invoice).where(Invoice.id == invoice_id))).scalar_one_or_none()
    if not inv:
        raise HTTPException(status_code=404, detail="Invoice not found")
    if current_user.role == UserRole.customer and inv.customer_id != current_user.id:
        raise HTTPException(status_code=403, detail="Access denied")
    return inv


@router.get("/{invoice_id}/pdf")
async def download_invoice_pdf(
    invoice_id: int,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    from app.utils.invoice_pdf import generate_invoice_pdf

    inv = (await db.execute(select(Invoice).where(Invoice.id == invoice_id))).scalar_one_or_none()
    if not inv:
        raise HTTPException(status_code=404, detail="Invoice not found")
    if current_user.role == UserRole.customer and inv.customer_id != current_user.id:
        raise HTTPException(status_code=403, detail="Access denied")

    customer = (await db.execute(select(User).where(User.id == inv.customer_id))).scalar_one_or_none()
    co = await get_company_dict(db)
    pdf_bytes = generate_invoice_pdf(inv, customer, co)
    return Response(
        content=pdf_bytes,
        media_type="application/pdf",
        headers={"Content-Disposition": f'attachment; filename="{inv.invoice_number}.pdf"'},
    )


@router.post("/{invoice_id}/payments", status_code=201)
async def record_payment(
    invoice_id: int,
    payload: PaymentIn,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_admin_or_sales),
):
    inv = (await db.execute(select(Invoice).where(Invoice.id == invoice_id))).scalar_one_or_none()
    if not inv:
        raise HTTPException(status_code=404, detail="Invoice not found")

    record = PaymentRecord(
        order_id=inv.order_id,
        invoice_id=invoice_id,
        amount=payload.amount,
        payment_mode=payload.payment_mode,
        reference_number=payload.reference_number,
        payment_date=payload.payment_date or datetime.now(timezone.utc),
        remarks=payload.remarks,
        recorded_by=current_user.id,
    )
    db.add(record)

    # Auto-mark invoice as paid if total payments >= grand_total
    paid_result = await db.execute(
        select(func.coalesce(func.sum(PaymentRecord.amount), 0.0))
        .where(PaymentRecord.invoice_id == invoice_id)
    )
    total_paid = float(paid_result.scalar_one()) + payload.amount
    if total_paid >= inv.grand_total:
        inv.status = InvoiceStatus.paid

    await db.flush()
    await log_action(db, user_id=current_user.id, action="payment.recorded", entity_type="invoice", entity_id=invoice_id, detail={"amount": payload.amount, "mode": payload.payment_mode})
    return {"message": "Payment recorded", "total_paid": total_paid, "invoice_status": inv.status}


@router.patch("/{invoice_id}/cancel", status_code=200)
async def cancel_invoice(
    invoice_id: int,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_admin_or_sales),
):
    """Cancel a draft or issued invoice. Paid invoices cannot be cancelled."""
    inv = (await db.execute(select(Invoice).where(Invoice.id == invoice_id))).scalar_one_or_none()
    if not inv:
        raise HTTPException(status_code=404, detail="Invoice not found")
    if inv.status == InvoiceStatus.paid:
        raise HTTPException(status_code=409, detail="Cannot cancel a paid invoice")
    if inv.status == InvoiceStatus.cancelled:
        raise HTTPException(status_code=409, detail="Invoice is already cancelled")
    inv.status = InvoiceStatus.cancelled
    inv.deleted_at = __import__("datetime").datetime.now(__import__("datetime").timezone.utc)
    await db.flush()
    await log_action(db, user_id=current_user.id, action="invoice.cancelled", entity_type="invoice", entity_id=invoice_id, detail={"invoice_number": inv.invoice_number})
    return {"message": "Invoice cancelled"}


@router.get("/{invoice_id}/payments")
async def list_payments(
    invoice_id: int,
    db: AsyncSession = Depends(get_db),
    _: User = Depends(require_admin_or_sales),
):
    result = await db.execute(
        select(PaymentRecord).where(PaymentRecord.invoice_id == invoice_id).order_by(PaymentRecord.payment_date)
    )
    return result.scalars().all()
