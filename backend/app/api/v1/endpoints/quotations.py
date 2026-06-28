import logging
from fastapi import APIRouter, Depends, HTTPException, Query, UploadFile, File, Form
from fastapi.responses import Response
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, func
from sqlalchemy.orm import selectinload
from typing import Optional
from datetime import datetime, timezone
from pydantic import BaseModel

logger = logging.getLogger(__name__)

from app.core.database import get_db
from app.api.deps import get_current_user, require_admin_or_sales, require_permission
from app.models.user import User, UserRole
from app.models.product import Product
from app.models.order import Order, OrderItem
from app.models.quotation import (
    Quotation, QuotationApproval,
    QuotationStatus, ApprovalLevel, ApprovalStatus, CustomerCategory,
)
from app.models.quotation_send import QuotationSend, SendChannel, SendStatus
from app.schemas.quotation import (
    QuotationCreate, QuotationUpdate, QuotationOut,
    ApprovalDecision, MarginOut,
)
from app.schemas.common import PaginatedResponse, MessageResponse
from app.utils.number_gen import build_quotation_number, build_quotation_reference
from app.services import quotation_service as svc
from app.utils.company import get_category_discounts, get_approval_thresholds
from app.utils.audit import log_action


class SendRequest(BaseModel):
    recipient: str   # email address or phone number (+91XXXXXXXXXX)


class SendOut(BaseModel):
    id: int
    channel: str
    recipient: str
    status: str
    pdf_url: Optional[str] = None
    sent_at: Optional[datetime] = None
    error: Optional[str] = None
    created_at: datetime
    model_config = {"from_attributes": True}

router = APIRouter(prefix="/quotations", tags=["quotations"])

# Statuses during which a quotation's contents may still be edited.
EDITABLE = {QuotationStatus.draft, QuotationStatus.negotiation}
# Who may approve each level.
APPROVER_ROLES = {
    ApprovalLevel.manager: {UserRole.admin, UserRole.sales},
    ApprovalLevel.director: {UserRole.admin},
}


async def _next_sequence(db: AsyncSession, year: int) -> int:
    """Sequential per-year counter for base quotation numbers."""
    prefix = f"QTN-{year}-"
    result = await db.execute(
        select(func.count(func.distinct(Quotation.quotation_number))).where(
            Quotation.quotation_number.like(f"{prefix}%")
        )
    )
    return (result.scalar_one() or 0) + 1


async def _load(db: AsyncSession, quotation_id: int) -> Quotation:
    result = await db.execute(
        select(Quotation)
        .options(selectinload(Quotation.items), selectinload(Quotation.approvals))
        .where(Quotation.id == quotation_id)
    )
    quotation = result.scalar_one_or_none()
    if not quotation:
        raise HTTPException(status_code=404, detail="Quotation not found")
    return quotation


async def _fetch_products(db: AsyncSession, items) -> dict[int, Product]:
    ids = [i.product_id for i in items if i.product_id]
    if not ids:
        return {}
    result = await db.execute(select(Product).where(Product.id.in_(ids)))
    by_id = {p.id: p for p in result.scalars().all()}
    missing = set(ids) - set(by_id)
    if missing:
        raise HTTPException(status_code=404, detail=f"Products not found: {sorted(missing)}")
    return by_id


@router.post("", response_model=QuotationOut, status_code=201)
async def create_quotation(
    payload: QuotationCreate,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_admin_or_sales),
):
    if not payload.items:
        raise HTTPException(status_code=400, detail="At least one item is required")

    products = await _fetch_products(db, payload.items)
    cat_discounts = await get_category_discounts(db)
    thresholds = await get_approval_thresholds(db)
    year = datetime.now().year
    seq = await _next_sequence(db, year)
    number = build_quotation_number(year, seq)

    quotation = Quotation(
        quotation_number=number,
        version=1,
        reference=build_quotation_reference(number, 1),
        is_latest=True,
        customer_id=payload.customer_id,
        customer_category=payload.customer_category,
        sales_person_id=payload.sales_person_id or current_user.id,
        status=QuotationStatus.draft,
        project_name=payload.project_name,
        project_location=payload.project_location,
        place_of_supply=payload.place_of_supply,
        is_interstate=payload.is_interstate,
        valid_till=payload.valid_till,
        additional_charges=[c.model_dump() for c in payload.additional_charges],
        terms=payload.terms,
        notes=payload.notes,
        created_by=current_user.id,
    )
    quotation.items = svc.build_items(payload.items, products, payload.customer_category, cat_discounts)
    svc.recompute_quotation(quotation, thresholds)

    db.add(quotation)
    await db.flush()
    await db.refresh(quotation, ["items", "approvals"])
    return quotation


@router.get("", response_model=PaginatedResponse[QuotationOut])
async def list_quotations(
    page: int = Query(1, ge=1),
    size: int = Query(20, ge=1, le=100),
    status: Optional[QuotationStatus] = None,
    customer_id: Optional[int] = None,
    sales_person_id: Optional[int] = None,
    customer_category: Optional[str] = None,
    search: Optional[str] = None,
    date_from: Optional[datetime] = None,
    date_to: Optional[datetime] = None,
    latest_only: bool = True,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    query = select(Quotation).options(
        selectinload(Quotation.items), selectinload(Quotation.approvals)
    ).where(Quotation.deleted_at.is_(None))

    if current_user.role == UserRole.customer:
        query = query.where(Quotation.customer_id == current_user.id)
    elif current_user.role == UserRole.sales:
        query = query.where(Quotation.sales_person_id == current_user.id)

    if latest_only:
        query = query.where(Quotation.is_latest.is_(True))
    if status:
        query = query.where(Quotation.status == status)
    if customer_id:
        query = query.where(Quotation.customer_id == customer_id)
    if sales_person_id:
        query = query.where(Quotation.sales_person_id == sales_person_id)
    if customer_category:
        query = query.where(Quotation.customer_category == customer_category)
    if search:
        query = query.where(
            Quotation.reference.ilike(f"%{search}%") | Quotation.project_name.ilike(f"%{search}%")
        )
    if date_from:
        query = query.where(Quotation.created_at >= date_from)
    if date_to:
        query = query.where(Quotation.created_at <= date_to)

    query = query.order_by(Quotation.created_at.desc())
    total = (await db.execute(select(func.count()).select_from(query.subquery()))).scalar_one()
    result = await db.execute(query.offset((page - 1) * size).limit(size))
    return PaginatedResponse(
        items=result.scalars().all(), total=total, page=page, size=size, pages=-(-total // size)
    )


@router.get("/{quotation_id}", response_model=QuotationOut)
async def get_quotation(
    quotation_id: int,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    quotation = await _load(db, quotation_id)
    if current_user.role == UserRole.customer and quotation.customer_id != current_user.id:
        raise HTTPException(status_code=403, detail="Access denied")
    return quotation


@router.patch("/{quotation_id}", response_model=QuotationOut)
async def update_quotation(
    quotation_id: int,
    payload: QuotationUpdate,
    db: AsyncSession = Depends(get_db),
    _: User = Depends(require_admin_or_sales),
):
    quotation = await _load(db, quotation_id)
    if quotation.deleted_at is not None:
        raise HTTPException(status_code=404, detail="Quotation not found")
    if quotation.status not in EDITABLE:
        raise HTTPException(
            status_code=409,
            detail=f"Cannot edit a quotation in '{quotation.status.value}' status",
        )

    data = payload.model_dump(exclude_unset=True)

    # Optimistic locking
    incoming_version = data.pop("version_no", None)
    if incoming_version is not None and incoming_version != quotation.version_no:
        raise HTTPException(
            status_code=409,
            detail=f"Conflict: record was modified by another user (expected version {incoming_version}, current {quotation.version_no})",
        )

    items_data = data.pop("items", None)
    charges = data.pop("additional_charges", None)
    if charges is not None:
        quotation.additional_charges = charges
    for key, val in data.items():
        setattr(quotation, key, val)

    if items_data is not None:
        products = await _fetch_products(db, payload.items)
        cat_discounts = await get_category_discounts(db)
        quotation.items = svc.build_items(payload.items, products, quotation.customer_category, cat_discounts)

    thresholds = await get_approval_thresholds(db)
    svc.recompute_quotation(quotation, thresholds)
    quotation.version_no = (quotation.version_no or 1) + 1
    await db.flush()
    await db.refresh(quotation, ["items", "approvals"])
    return quotation


@router.delete("/{quotation_id}", status_code=204)
async def delete_quotation(
    quotation_id: int,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_admin_or_sales),
):
    """Soft-delete a draft/rejected/expired quotation."""
    quotation = await _load(db, quotation_id)
    if quotation.deleted_at is not None:
        raise HTTPException(status_code=404, detail="Quotation not found")
    deletable = {QuotationStatus.draft, QuotationStatus.rejected, QuotationStatus.expired}
    if quotation.status not in deletable:
        raise HTTPException(
            status_code=409,
            detail=f"Cannot delete a quotation in '{quotation.status.value}' status",
        )
    quotation.deleted_at = datetime.now(timezone.utc)
    await db.flush()


@router.post("/{quotation_id}/submit", response_model=QuotationOut)
async def submit_quotation(
    quotation_id: int,
    db: AsyncSession = Depends(get_db),
    _: User = Depends(require_admin_or_sales),
):
    """Move draft -> approved (auto) or pending_approval (needs manager/director)."""
    quotation = await _load(db, quotation_id)
    if quotation.status not in EDITABLE:
        raise HTTPException(status_code=409, detail="Only draft/negotiation quotations can be submitted")

    thresholds = await get_approval_thresholds(db)
    svc.recompute_quotation(quotation, thresholds)
    approval = svc.required_approval(quotation, thresholds)
    if approval is None:
        quotation.status = QuotationStatus.approved
    else:
        approval.quotation_id = quotation.id
        db.add(approval)
        quotation.status = QuotationStatus.pending_approval

    await db.flush()
    await log_action(db, user_id=_.id, action="quotation.submitted", entity_type="quotation", entity_id=quotation.id, detail={"status": quotation.status.value, "discount": quotation.effective_discount_percent})
    await db.refresh(quotation, ["items", "approvals"])
    return quotation


@router.post("/{quotation_id}/decision", response_model=QuotationOut)
async def decide_approval(
    quotation_id: int,
    payload: ApprovalDecision,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_admin_or_sales),
):
    quotation = await _load(db, quotation_id)
    if quotation.status != QuotationStatus.pending_approval:
        raise HTTPException(status_code=409, detail="Quotation is not pending approval")

    pending = next((a for a in quotation.approvals if a.status == ApprovalStatus.pending), None)
    if pending is None:
        raise HTTPException(status_code=409, detail="No pending approval record")

    allowed = APPROVER_ROLES.get(pending.level, set())
    if current_user.role not in allowed:
        raise HTTPException(
            status_code=403,
            detail=f"{pending.level.value}-level approval requires one of: "
                   f"{', '.join(r.value for r in allowed)}",
        )

    pending.approver_id = current_user.id
    pending.comment = payload.comment
    pending.decided_at = svc.utcnow()
    if payload.approve:
        pending.status = ApprovalStatus.approved
        quotation.status = QuotationStatus.approved
    else:
        pending.status = ApprovalStatus.rejected
        quotation.status = QuotationStatus.rejected

    await db.flush()
    await log_action(db, user_id=current_user.id, action=f"quotation.{'approved' if payload.approve else 'rejected'}", entity_type="quotation", entity_id=quotation.id, detail={"level": pending.level.value, "comment": payload.comment})
    await db.refresh(quotation, ["items", "approvals"])
    return quotation


@router.post("/{quotation_id}/revise", response_model=QuotationOut, status_code=201)
async def revise_quotation(
    quotation_id: int,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_admin_or_sales),
):
    """Create the next version (V2, V3...) as an editable draft and demote the prior one."""
    source = await _load(db, quotation_id)
    if not source.is_latest:
        raise HTTPException(status_code=409, detail="Can only revise the latest version")

    new_version = source.version + 1
    revision = Quotation(
        quotation_number=source.quotation_number,
        version=new_version,
        reference=build_quotation_reference(source.quotation_number, new_version),
        is_latest=True,
        parent_id=source.id,
        customer_id=source.customer_id,
        customer_category=source.customer_category,
        sales_person_id=source.sales_person_id,
        status=QuotationStatus.draft,
        project_name=source.project_name,
        project_location=source.project_location,
        place_of_supply=source.place_of_supply,
        is_interstate=source.is_interstate,
        valid_till=source.valid_till,
        additional_charges=source.additional_charges,
        terms=source.terms,
        notes=source.notes,
        created_by=current_user.id,
    )
    revision.items = [
        type(it)(
            product_id=it.product_id,
            product_name=it.product_name,
            product_image=it.product_image,
            description=it.description,
            quantity=it.quantity,
            unit=it.unit,
            rate=it.rate,
            discount_percent=it.discount_percent,
            tax_percent=it.tax_percent,
            cost_price=it.cost_price,
            sort_order=it.sort_order,
        )
        for it in source.items
    ]
    for it in revision.items:
        svc.compute_item(it)
    svc.recompute_quotation(revision)

    source.is_latest = False
    source.status = QuotationStatus.revised
    db.add(revision)
    await db.flush()
    await db.refresh(revision, ["items", "approvals"])
    return revision


@router.post("/{quotation_id}/convert", response_model=MessageResponse)
async def convert_to_order(
    quotation_id: int,
    db: AsyncSession = Depends(get_db),
    _: User = Depends(require_admin_or_sales),
):
    """One-click Quotation -> Sales Order, carrying customer, items, prices, taxes."""
    from app.utils.number_gen import generate_order_number

    quotation = await _load(db, quotation_id)
    if quotation.status not in {QuotationStatus.approved, QuotationStatus.accepted}:
        raise HTTPException(
            status_code=409, detail="Only approved/accepted quotations can be converted"
        )
    if quotation.converted_order_id:
        raise HTTPException(status_code=409, detail="Quotation already converted")
    if quotation.valid_till and quotation.valid_till.date() < datetime.now().date():
        raise HTTPException(status_code=409, detail="Quotation has expired and cannot be converted")

    order = Order(
        order_number=generate_order_number(),
        customer_id=quotation.customer_id,
        subtotal=quotation.taxable_amount,
        discount=quotation.discount_total,
        tax=quotation.tax_total,
        total=quotation.grand_total,
        notes=f"Converted from {quotation.reference}",
        assigned_to=quotation.sales_person_id,
    )
    db.add(order)
    await db.flush()

    for it in quotation.items:
        if it.product_id is None:
            continue  # ad-hoc lines without a catalog product can't map to an order item
        db.add(OrderItem(
            order_id=order.id,
            product_id=it.product_id,
            quantity=int(it.quantity),
            unit_price=it.rate,
            total_price=it.line_total,
            product_snapshot={"name": it.product_name, "rate": it.rate},
        ))

    quotation.status = QuotationStatus.converted
    quotation.converted_order_id = order.id
    await db.flush()
    await log_action(db, user_id=_.id, action="quotation.converted", entity_type="quotation", entity_id=quotation.id, detail={"order_id": order.id, "order_number": order.order_number})
    return MessageResponse(message=f"Created order {order.order_number} from {quotation.reference}")


@router.get("/{quotation_id}/margin", response_model=MarginOut)
async def get_margin(
    quotation_id: int,
    db: AsyncSession = Depends(get_db),
    _: User = Depends(require_permission("Quotations", "approve")),
):
    quotation = await _load(db, quotation_id)
    return MarginOut(
        cost_total=quotation.cost_total,
        taxable_amount=quotation.taxable_amount,
        gross_profit=quotation.gross_profit,
        margin_percent=quotation.margin_percent,
    )


@router.get("/{quotation_id}/revisions", response_model=list[QuotationOut])
async def list_revisions(
    quotation_id: int,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    quotation = await _load(db, quotation_id)
    if current_user.role == UserRole.customer and quotation.customer_id != current_user.id:
        raise HTTPException(status_code=403, detail="Access denied")
    result = await db.execute(
        select(Quotation)
        .options(selectinload(Quotation.items), selectinload(Quotation.approvals))
        .where(Quotation.quotation_number == quotation.quotation_number)
        .order_by(Quotation.version.asc())
    )
    return result.scalars().all()


# ── PDF Download ───────────────────────────────────────────────────────────────

@router.get("/{quotation_id}/pdf")
async def download_pdf(
    quotation_id: int,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """Generate and stream the branded PDF for a quotation."""
    from app.utils.pdf_generator import generate_quotation_pdf
    from app.workers.notifications import _quotation_to_dict

    quotation = await _load(db, quotation_id)
    if current_user.role == UserRole.customer and quotation.customer_id != current_user.id:
        raise HTTPException(status_code=403, detail="Access denied")

    result = await db.execute(
        select(User).where(User.id == quotation.customer_id)
    )
    customer = result.scalar_one_or_none()
    q_dict = _quotation_to_dict(quotation, customer)
    portal_url = f"http://localhost:3000/quotation/{quotation.reference}"
    pdf_bytes = generate_quotation_pdf(q_dict, portal_url=portal_url)

    return Response(
        content=pdf_bytes,
        media_type="application/pdf",
        headers={"Content-Disposition": f'attachment; filename="{quotation.reference}.pdf"'},
    )


# ── Email & WhatsApp Send ──────────────────────────────────────────────────────

@router.post("/{quotation_id}/send-email", response_model=SendOut, status_code=201)
async def send_email(
    quotation_id: int,
    payload: SendRequest,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_admin_or_sales),
):
    """Queue an email with the PDF quotation attached. Status tracked in quotation_sends."""
    from app.workers.notifications import send_quotation_email

    quotation = await _load(db, quotation_id)
    if quotation.status not in {QuotationStatus.approved, QuotationStatus.sent,
                                 QuotationStatus.viewed, QuotationStatus.accepted,
                                 QuotationStatus.negotiation, QuotationStatus.draft}:
        raise HTTPException(status_code=409, detail="Quotation cannot be sent in its current status")

    send = QuotationSend(
        quotation_id=quotation_id,
        channel=SendChannel.email,
        recipient=payload.recipient,
        status=SendStatus.queued,
        sent_by=current_user.id,
    )
    db.add(send)
    await db.flush()
    send_id = send.id

    # Update status to 'sent' so it's visible on the list
    if quotation.status == QuotationStatus.approved:
        quotation.status = QuotationStatus.sent
    await db.flush()

    # Queue the Celery task
    try:
        send_quotation_email.delay(send_id)
    except Exception:
        logger.warning("Celery not available — quotation email skipped for send %s", send_id)
    await db.refresh(send)
    return send


@router.post("/{quotation_id}/send-whatsapp", response_model=SendOut, status_code=201)
async def send_whatsapp(
    quotation_id: int,
    payload: SendRequest,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_admin_or_sales),
):
    """Queue a WhatsApp message with PDF link. Requires Twilio credentials in .env."""
    from app.workers.notifications import send_quotation_whatsapp

    quotation = await _load(db, quotation_id)
    send = QuotationSend(
        quotation_id=quotation_id,
        channel=SendChannel.whatsapp,
        recipient=payload.recipient,
        status=SendStatus.queued,
        sent_by=current_user.id,
    )
    db.add(send)
    await db.flush()
    send_id = send.id

    if quotation.status == QuotationStatus.approved:
        quotation.status = QuotationStatus.sent
    await db.flush()

    try:
        send_quotation_whatsapp.delay(send_id)
    except Exception:
        logger.warning("Celery not available — quotation WhatsApp skipped for send %s", send_id)
    await db.refresh(send)
    return send


@router.get("/{quotation_id}/sends", response_model=list[SendOut])
async def list_sends(
    quotation_id: int,
    db: AsyncSession = Depends(get_db),
    _: User = Depends(require_admin_or_sales),
):
    """History of all email/WhatsApp sends for a quotation."""
    result = await db.execute(
        select(QuotationSend)
        .where(QuotationSend.quotation_id == quotation_id)
        .order_by(QuotationSend.created_at.desc())
    )
    return result.scalars().all()


# ── Attachments ────────────────────────────────────────────────────────────────

class AttachmentOut(BaseModel):
    id: int
    quotation_id: int
    type: str
    filename: str
    url: str
    size_bytes: Optional[int]
    uploaded_by: Optional[int]
    created_at: datetime
    model_config = {"from_attributes": True}


@router.post("/{quotation_id}/attachments", response_model=AttachmentOut, status_code=201)
async def upload_attachment(
    quotation_id: int,
    file: UploadFile = File(...),
    attachment_type: str = Form("other"),
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_admin_or_sales),
):
    """Upload a file (drawing, BOQ, site image, etc.) linked to a quotation."""
    from app.utils.storage import upload_file
    from app.models.quotation_attachment import QuotationAttachment, AttachmentType

    await _load(db, quotation_id)  # 404 guard

    content = await file.read()
    size = len(content)
    # Re-set position for the storage helper
    import io
    file.file = io.BytesIO(content)  # type: ignore

    try:
        at = AttachmentType(attachment_type)
    except ValueError:
        at = AttachmentType.other

    url = await upload_file(file, folder=f"quotations/{quotation_id}")
    att = QuotationAttachment(
        quotation_id=quotation_id,
        type=at,
        filename=file.filename or "attachment",
        url=url,
        size_bytes=size,
        uploaded_by=current_user.id,
    )
    db.add(att)
    await db.flush()
    await db.refresh(att)
    return att


@router.get("/{quotation_id}/attachments", response_model=list[AttachmentOut])
async def list_attachments(
    quotation_id: int,
    db: AsyncSession = Depends(get_db),
    _: User = Depends(require_admin_or_sales),
):
    from app.models.quotation_attachment import QuotationAttachment
    result = await db.execute(
        select(QuotationAttachment)
        .where(QuotationAttachment.quotation_id == quotation_id)
        .order_by(QuotationAttachment.created_at.desc())
    )
    return result.scalars().all()


@router.delete("/{quotation_id}/attachments/{attachment_id}", status_code=204)
async def delete_attachment(
    quotation_id: int,
    attachment_id: int,
    db: AsyncSession = Depends(get_db),
    _: User = Depends(require_admin_or_sales),
):
    from app.models.quotation_attachment import QuotationAttachment
    result = await db.execute(
        select(QuotationAttachment)
        .where(QuotationAttachment.id == attachment_id, QuotationAttachment.quotation_id == quotation_id)
    )
    att = result.scalar_one_or_none()
    if not att:
        raise HTTPException(status_code=404, detail="Attachment not found")
    await db.delete(att)
    await db.flush()
