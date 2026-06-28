"""Public customer portal endpoints — no auth required, token-gated instead."""
from fastapi import APIRouter, HTTPException, Query
from fastapi.responses import Response
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select
from sqlalchemy.orm import selectinload
from fastapi import Depends
from pydantic import BaseModel
from typing import Optional
from jose import JWTError

from app.core.database import get_db
from app.core.security import decode_portal_token, create_portal_token
from app.api.deps import require_admin_or_sales
from app.models.quotation import Quotation, QuotationStatus
from app.models.user import User
from app.schemas.quotation import QuotationOut
from app.utils.company import get_company_dict

router = APIRouter(prefix="/portal", tags=["customer-portal"])


class PortalAction(BaseModel):
    action: str          # "accept" | "reject" | "request_changes"
    message: Optional[str] = None


class PortalQuotationOut(BaseModel):
    """Stripped-down quotation for the public portal — no internal margin/cost data."""
    id: int
    reference: str
    version: int
    status: str
    customer_category: str
    project_name: Optional[str]
    project_location: Optional[str]
    is_interstate: bool
    quotation_date: str
    valid_till: Optional[str]
    subtotal: float
    discount_total: float
    taxable_amount: float
    cgst: float
    sgst: float
    igst: float
    tax_total: float
    additional_charges: Optional[list]
    additional_charges_total: float
    grand_total: float
    terms: Optional[dict]
    notes: Optional[str]
    items: list
    company_name: str = ""
    company_phone: str = ""
    company_email: str = ""


async def _load_by_token(token: str, db: AsyncSession) -> Quotation:
    try:
        qid = decode_portal_token(token)
    except JWTError:
        raise HTTPException(status_code=401, detail="Invalid or expired portal link")
    result = await db.execute(
        select(Quotation)
        .options(selectinload(Quotation.items), selectinload(Quotation.approvals))
        .where(Quotation.id == qid)
    )
    q = result.scalar_one_or_none()
    if not q:
        raise HTTPException(status_code=404, detail="Quotation not found")
    return q


@router.get("/quotation", response_model=PortalQuotationOut)
async def portal_view_quotation(
    token: str = Query(..., description="Portal access token from email/WhatsApp link"),
    db: AsyncSession = Depends(get_db),
):
    """Public endpoint: fetch quotation for customer portal using a signed token."""
    q = await _load_by_token(token, db)
    co = await get_company_dict(db)

    # Mark as 'viewed' if currently 'sent'
    if q.status == QuotationStatus.sent:
        q.status = QuotationStatus.viewed
        await db.flush()

    return PortalQuotationOut(
        id=q.id,
        reference=q.reference,
        version=q.version,
        status=q.status.value,
        customer_category=q.customer_category.value,
        project_name=q.project_name,
        project_location=q.project_location,
        is_interstate=q.is_interstate,
        quotation_date=str(q.quotation_date)[:10] if q.quotation_date else "",
        valid_till=str(q.valid_till)[:10] if q.valid_till else None,
        subtotal=q.subtotal,
        discount_total=q.discount_total,
        taxable_amount=q.taxable_amount,
        cgst=q.cgst,
        sgst=q.sgst,
        igst=q.igst,
        tax_total=q.tax_total,
        additional_charges=q.additional_charges,
        additional_charges_total=q.additional_charges_total,
        grand_total=q.grand_total,
        terms=q.terms,
        notes=None,
        items=[
            {
                "product_name": it.product_name,
                "description": it.description,
                "quantity": it.quantity,
                "unit": it.unit,
                "rate": it.rate,
                "discount_percent": it.discount_percent,
                "tax_percent": it.tax_percent,
                "line_subtotal": it.line_subtotal,
                "discount_amount": it.discount_amount,
                "line_taxable": it.line_taxable,
                "line_tax": it.line_tax,
                "line_total": it.line_total,
            }
            for it in q.items
        ],
        company_name=co["name"],
        company_phone=co["phone"],
        company_email=co["email"],
    )


@router.post("/quotation/action")
async def portal_action(
    token: str = Query(...),
    payload: PortalAction = ...,
    db: AsyncSession = Depends(get_db),
):
    """Customer accepts, rejects, or requests changes via the portal."""
    q = await _load_by_token(token, db)

    if q.status in {QuotationStatus.converted, QuotationStatus.expired, QuotationStatus.revised}:
        raise HTTPException(status_code=409, detail=f"Cannot act on a quotation in '{q.status.value}' status")

    if payload.action == "accept":
        q.status = QuotationStatus.accepted
        msg = f"Quotation {q.reference} accepted by customer."
    elif payload.action == "reject":
        q.status = QuotationStatus.rejected
        msg = f"Quotation {q.reference} rejected by customer."
        if payload.message:
            msg += f" Reason: {payload.message}"
    elif payload.action == "request_changes":
        q.status = QuotationStatus.negotiation
        msg = f"Customer requested changes on {q.reference}."
        if payload.message:
            msg += f" Message: {payload.message}"
    else:
        raise HTTPException(status_code=400, detail="action must be accept | reject | request_changes")

    if payload.message and q.notes is not None:
        q.notes = q.notes + f"\n[Customer] {payload.message}"
    elif payload.message:
        q.notes = f"[Customer] {payload.message}"

    await db.flush()
    return {"status": q.status.value, "message": msg}


@router.get("/quotation/pdf")
async def portal_pdf(
    token: str = Query(...),
    db: AsyncSession = Depends(get_db),
):
    """Generate PDF for customer portal download."""
    from app.utils.pdf_generator import generate_quotation_pdf
    from app.workers.notifications import _quotation_to_dict

    q = await _load_by_token(token, db)
    result = await db.execute(select(User).where(User.id == q.customer_id))
    customer = result.scalar_one_or_none()
    co = await get_company_dict(db)
    q_dict = _quotation_to_dict(q, customer)
    portal_url = f"{co['frontend_url']}/quotation/{q.reference}?token={token}"
    pdf_bytes = generate_quotation_pdf(q_dict, company=co, portal_url=portal_url)
    return Response(
        content=pdf_bytes,
        media_type="application/pdf",
        headers={"Content-Disposition": f'attachment; filename="{q.reference}.pdf"'},
    )


@router.get("/quotation/token")
async def get_portal_token(
    quotation_id: int,
    db: AsyncSession = Depends(get_db),
    _: User = Depends(require_admin_or_sales),
):
    """Generate a fresh 30-day portal token for a quotation (called by send-email/send-whatsapp tasks)."""
    result = await db.execute(select(Quotation).where(Quotation.id == quotation_id))
    q = result.scalar_one_or_none()
    if not q:
        raise HTTPException(status_code=404, detail="Quotation not found")
    co = await get_company_dict(db)
    token = create_portal_token(q.id)
    return {"token": token, "url": f"{co['frontend_url']}/quotation/{q.reference}?token={token}"}
