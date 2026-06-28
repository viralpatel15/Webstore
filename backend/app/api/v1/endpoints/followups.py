from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, func
from sqlalchemy.orm import selectinload
from typing import Optional
from datetime import datetime, timezone
from pydantic import BaseModel

from app.core.database import get_db
from app.api.deps import get_current_user, require_admin_or_sales
from app.models.user import User
from app.models.followup import FollowUp, FollowUpType, FollowUpStatus
from app.schemas.common import PaginatedResponse

router = APIRouter(prefix="/follow-ups", tags=["follow-ups"])


class FollowUpCreate(BaseModel):
    quotation_id: int
    type: FollowUpType
    scheduled_at: datetime
    assigned_to: Optional[int] = None
    notes: Optional[str] = None


class FollowUpUpdate(BaseModel):
    type: Optional[FollowUpType] = None
    scheduled_at: Optional[datetime] = None
    assigned_to: Optional[int] = None
    notes: Optional[str] = None
    status: Optional[FollowUpStatus] = None
    outcome: Optional[str] = None
    next_followup_date: Optional[datetime] = None


class FollowUpOut(BaseModel):
    id: int
    quotation_id: int
    type: FollowUpType
    status: FollowUpStatus
    scheduled_at: datetime
    completed_at: Optional[datetime]
    assigned_to: Optional[int]
    notes: Optional[str]
    outcome: Optional[str]
    next_followup_date: Optional[datetime]
    created_by: Optional[int]
    created_at: datetime
    updated_at: datetime
    model_config = {"from_attributes": True}


@router.post("", response_model=FollowUpOut, status_code=201)
async def create_followup(
    payload: FollowUpCreate,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_admin_or_sales),
):
    fu = FollowUp(
        quotation_id=payload.quotation_id,
        type=payload.type,
        scheduled_at=payload.scheduled_at,
        assigned_to=payload.assigned_to or current_user.id,
        notes=payload.notes,
        created_by=current_user.id,
    )
    db.add(fu)
    await db.flush()
    await db.refresh(fu)
    return fu


@router.get("", response_model=PaginatedResponse[FollowUpOut])
async def list_followups(
    page: int = Query(1, ge=1),
    size: int = Query(20, ge=1, le=100),
    quotation_id: Optional[int] = None,
    status: Optional[FollowUpStatus] = None,
    assigned_to: Optional[int] = None,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_admin_or_sales),
):
    query = select(FollowUp)
    if quotation_id:
        query = query.where(FollowUp.quotation_id == quotation_id)
    if status:
        query = query.where(FollowUp.status == status)
    if assigned_to:
        query = query.where(FollowUp.assigned_to == assigned_to)
    query = query.order_by(FollowUp.scheduled_at.asc())

    total = (await db.execute(select(func.count()).select_from(query.subquery()))).scalar_one()
    result = await db.execute(query.offset((page - 1) * size).limit(size))
    return PaginatedResponse(
        items=result.scalars().all(), total=total, page=page, size=size, pages=-(-total // size)
    )


@router.patch("/{followup_id}", response_model=FollowUpOut)
async def update_followup(
    followup_id: int,
    payload: FollowUpUpdate,
    db: AsyncSession = Depends(get_db),
    _: User = Depends(require_admin_or_sales),
):
    result = await db.execute(select(FollowUp).where(FollowUp.id == followup_id))
    fu = result.scalar_one_or_none()
    if not fu:
        raise HTTPException(status_code=404, detail="Follow-up not found")
    for key, val in payload.model_dump(exclude_unset=True).items():
        setattr(fu, key, val)
    if payload.status == FollowUpStatus.completed and not fu.completed_at:
        fu.completed_at = datetime.now(timezone.utc)
    await db.flush()
    await db.refresh(fu)
    return fu


@router.delete("/{followup_id}", status_code=204)
async def delete_followup(
    followup_id: int,
    db: AsyncSession = Depends(get_db),
    _: User = Depends(require_admin_or_sales),
):
    result = await db.execute(select(FollowUp).where(FollowUp.id == followup_id))
    fu = result.scalar_one_or_none()
    if not fu:
        raise HTTPException(status_code=404, detail="Follow-up not found")
    await db.delete(fu)
    await db.flush()
