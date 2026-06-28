from fastapi import APIRouter, Depends, HTTPException, Query, UploadFile, File
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, func
from sqlalchemy.orm import selectinload
from typing import Optional

from app.core.database import get_db
from app.api.deps import get_current_user, require_engineer
from app.models.user import User, UserRole
from app.models.service import ServiceBooking, ServiceImage, ServiceStatus
from app.schemas.service import ServiceBookingCreate, ServiceBookingUpdate, ServiceBookingOut
from app.schemas.common import PaginatedResponse
from app.utils.number_gen import generate_booking_number
from app.utils.storage import upload_file

router = APIRouter(prefix="/services", tags=["services"])


@router.post("", response_model=ServiceBookingOut, status_code=201)
async def create_service_booking(
    payload: ServiceBookingCreate,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    booking = ServiceBooking(
        booking_number=generate_booking_number(),
        customer_id=current_user.id,
        **payload.model_dump(),
    )
    db.add(booking)
    await db.flush()
    await db.refresh(booking, ["images"])
    return booking


@router.get("", response_model=PaginatedResponse[ServiceBookingOut])
async def list_service_bookings(
    page: int = Query(1, ge=1),
    size: int = Query(20, ge=1, le=100),
    status: Optional[ServiceStatus] = None,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    query = select(ServiceBooking).options(selectinload(ServiceBooking.images))

    if current_user.role == UserRole.customer:
        query = query.where(ServiceBooking.customer_id == current_user.id)
    elif current_user.role == UserRole.engineer:
        query = query.where(ServiceBooking.assigned_engineer_id == current_user.id)

    if status:
        query = query.where(ServiceBooking.status == status)
    query = query.order_by(ServiceBooking.created_at.desc())

    total_result = await db.execute(select(func.count()).select_from(query.subquery()))
    total = total_result.scalar_one()

    result = await db.execute(query.offset((page - 1) * size).limit(size))
    return PaginatedResponse(items=result.scalars().all(), total=total, page=page, size=size, pages=-(-total // size))


@router.get("/{booking_id}", response_model=ServiceBookingOut)
async def get_service_booking(
    booking_id: int,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    result = await db.execute(
        select(ServiceBooking).options(selectinload(ServiceBooking.images)).where(ServiceBooking.id == booking_id)
    )
    booking = result.scalar_one_or_none()
    if not booking:
        raise HTTPException(status_code=404, detail="Service booking not found")
    if current_user.role == UserRole.customer and booking.customer_id != current_user.id:
        raise HTTPException(status_code=403, detail="Access denied")
    return booking


@router.patch("/{booking_id}", response_model=ServiceBookingOut)
async def update_service_booking(
    booking_id: int,
    payload: ServiceBookingUpdate,
    db: AsyncSession = Depends(get_db),
    _: User = Depends(require_engineer),
):
    result = await db.execute(
        select(ServiceBooking).options(selectinload(ServiceBooking.images)).where(ServiceBooking.id == booking_id)
    )
    booking = result.scalar_one_or_none()
    if not booking:
        raise HTTPException(status_code=404, detail="Service booking not found")
    for key, val in payload.model_dump(exclude_unset=True).items():
        setattr(booking, key, val)
    await db.flush()
    await db.refresh(booking)
    return booking


@router.post("/{booking_id}/images", status_code=201)
async def upload_service_image(
    booking_id: int,
    file: UploadFile = File(...),
    image_type: str = "before",
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    result = await db.execute(select(ServiceBooking).where(ServiceBooking.id == booking_id))
    if not result.scalar_one_or_none():
        raise HTTPException(status_code=404, detail="Service booking not found")

    url = await upload_file(file, folder=f"services/{booking_id}")
    img = ServiceImage(booking_id=booking_id, url=url, image_type=image_type, uploaded_by=current_user.id)
    db.add(img)
    await db.flush()
    return {"url": url, "id": img.id}
