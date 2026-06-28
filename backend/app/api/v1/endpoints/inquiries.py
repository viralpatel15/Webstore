from fastapi import APIRouter, Depends, HTTPException, Query, Request
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, func, or_
from typing import Optional, List
from pydantic import BaseModel

from app.core.database import get_db
from app.api.deps import get_current_user, require_admin_or_sales
from app.models.user import User, UserRole
from app.models.inquiry import Inquiry, InquiryStatus
from app.utils.scope import apply_owner_scope
from app.schemas.inquiry import InquiryCreate, InquiryUpdate, InquiryOut
from app.schemas.common import PaginatedResponse
from app.utils.number_gen import generate_inquiry_number
from app.utils.audit import log_action
from app.api.deps import require_admin

router = APIRouter(prefix="/inquiries", tags=["inquiries"])


@router.post("", response_model=InquiryOut, status_code=201)
async def create_inquiry(payload: InquiryCreate, db: AsyncSession = Depends(get_db)):
    inquiry = Inquiry(
        inquiry_number=generate_inquiry_number(),
        **payload.model_dump(),
    )
    db.add(inquiry)
    await db.flush()
    await db.refresh(inquiry)
    return inquiry


@router.get("", response_model=PaginatedResponse[InquiryOut])
async def list_inquiries(
    page: int = Query(1, ge=1),
    size: int = Query(20, ge=1, le=100),
    status: Optional[InquiryStatus] = None,
    search: Optional[str] = Query(None),
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_admin_or_sales),
):
    query = select(Inquiry)
    query = await apply_owner_scope(query, Inquiry, current_user, db)
    if status:
        query = query.where(Inquiry.status == status)
    if search:
        like = f"%{search}%"
        query = query.where(
            or_(
                Inquiry.name.ilike(like),
                Inquiry.inquiry_number.ilike(like),
                Inquiry.phone.ilike(like),
                Inquiry.email.ilike(like),
            )
        )
    query = query.order_by(Inquiry.created_at.desc())

    total_result = await db.execute(select(func.count()).select_from(query.subquery()))
    total = total_result.scalar_one()

    result = await db.execute(query.offset((page - 1) * size).limit(size))
    return PaginatedResponse(items=result.scalars().all(), total=total, page=page, size=size, pages=-(-total // size))


@router.get("/{inquiry_id}", response_model=InquiryOut)
async def get_inquiry(
    inquiry_id: int,
    db: AsyncSession = Depends(get_db),
    _: User = Depends(require_admin_or_sales),
):
    result = await db.execute(select(Inquiry).where(Inquiry.id == inquiry_id))
    inquiry = result.scalar_one_or_none()
    if not inquiry:
        raise HTTPException(status_code=404, detail="Inquiry not found")
    return inquiry


@router.patch("/{inquiry_id}", response_model=InquiryOut)
async def update_inquiry(
    inquiry_id: int,
    payload: InquiryUpdate,
    db: AsyncSession = Depends(get_db),
    _: User = Depends(require_admin_or_sales),
):
    result = await db.execute(select(Inquiry).where(Inquiry.id == inquiry_id))
    inquiry = result.scalar_one_or_none()
    if not inquiry:
        raise HTTPException(status_code=404, detail="Inquiry not found")
    for key, val in payload.model_dump(exclude_unset=True).items():
        setattr(inquiry, key, val)
    await db.flush()
    await db.refresh(inquiry)
    return inquiry


@router.delete("/{inquiry_id}", status_code=204)
async def delete_inquiry(
    inquiry_id: int,
    request: Request,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_admin),
):
    """Hard-delete an inquiry (admin only). Use only for test/spam records."""
    result = await db.execute(select(Inquiry).where(Inquiry.id == inquiry_id))
    inquiry = result.scalar_one_or_none()
    if not inquiry:
        raise HTTPException(status_code=404, detail="Inquiry not found")
    await log_action(
        db, user_id=current_user.id, action="inquiry.deleted", entity_type="inquiry",
        entity_id=inquiry_id, detail={"inquiry_number": inquiry.inquiry_number},
        ip_address=request.client.host if request.client else None,
    )
    await db.delete(inquiry)
    await db.flush()


# ── Bulk Operations ────────────────────────────────────────────────────────────

class BulkInquiryAssign(BaseModel):
    inquiry_ids: List[int]
    assigned_to: int


class BulkInquiryStatus(BaseModel):
    inquiry_ids: List[int]
    status: InquiryStatus


@router.post("/bulk/assign", status_code=200)
async def bulk_assign_inquiries(
    payload: BulkInquiryAssign,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_admin_or_sales),
):
    """Assign multiple inquiries to a staff member at once."""
    if not payload.inquiry_ids or len(payload.inquiry_ids) > 100:
        raise HTTPException(status_code=400, detail="1–100 inquiry IDs required")
    result = await db.execute(select(Inquiry).where(Inquiry.id.in_(payload.inquiry_ids)))
    inquiries = result.scalars().all()
    for inq in inquiries:
        inq.assigned_to = payload.assigned_to
    await db.flush()
    return {"updated": len(inquiries)}


@router.post("/bulk/status", status_code=200)
async def bulk_update_inquiry_status(
    payload: BulkInquiryStatus,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_admin_or_sales),
):
    """Update status on multiple inquiries at once."""
    if not payload.inquiry_ids or len(payload.inquiry_ids) > 100:
        raise HTTPException(status_code=400, detail="1–100 inquiry IDs required")
    result = await db.execute(select(Inquiry).where(Inquiry.id.in_(payload.inquiry_ids)))
    inquiries = result.scalars().all()
    for inq in inquiries:
        inq.status = payload.status
    await db.flush()
    return {"updated": len(inquiries)}
