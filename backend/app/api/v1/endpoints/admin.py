from fastapi import APIRouter, Depends, Query, HTTPException
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, func, or_
from sqlalchemy.orm import selectinload
from datetime import datetime, timezone, timedelta
from typing import Optional
from pydantic import BaseModel, EmailStr

from app.core.database import get_db
from app.api.deps import require_admin, require_admin_or_sales, get_current_user, get_user_permissions
from app.models.user import User, UserRole
from app.models.rbac import Role, UserRole as UserRoleModel
from app.models.order import Order, OrderStatus
from app.models.inquiry import Inquiry, InquiryStatus
from app.models.service import ServiceBooking, ServiceStatus
from app.models.audit_log import AuditLog
from app.schemas.common import DashboardStats
from app.schemas.user import UserOut, UserUpdate
from app.core.security import get_password_hash

router = APIRouter(prefix="/admin", tags=["admin"])


@router.get("/dashboard", response_model=DashboardStats)
async def get_dashboard_stats(
    db: AsyncSession = Depends(get_db),
    _: User = Depends(require_admin),
):
    now = datetime.now(timezone.utc)
    month_start = now.replace(day=1, hour=0, minute=0, second=0, microsecond=0)

    total_orders = (await db.execute(select(func.count(Order.id)))).scalar_one()
    pending_orders = (await db.execute(select(func.count(Order.id)).where(Order.status == OrderStatus.pending))).scalar_one()
    pending_services = (await db.execute(select(func.count(ServiceBooking.id)).where(ServiceBooking.status == ServiceStatus.pending))).scalar_one()
    new_inquiries = (await db.execute(select(func.count(Inquiry.id)).where(Inquiry.status == InquiryStatus.new))).scalar_one()
    new_customers = (await db.execute(select(func.count(User.id)).where(User.created_at >= month_start))).scalar_one()
    monthly_revenue = (await db.execute(select(func.coalesce(func.sum(Order.total), 0)).where(Order.created_at >= month_start))).scalar_one()
    total_sales = (await db.execute(select(func.coalesce(func.sum(Order.total), 0)))).scalar_one()

    return DashboardStats(
        total_sales=float(total_sales),
        total_orders=total_orders,
        pending_orders=pending_orders,
        pending_services=pending_services,
        monthly_revenue=float(monthly_revenue),
        new_customers=new_customers,
        new_inquiries=new_inquiries,
    )


class CustomerCreate(BaseModel):
    full_name: str
    email: EmailStr
    phone: Optional[str] = None
    address: Optional[str] = None
    address_line2: Optional[str] = None
    city: Optional[str] = None
    state: Optional[str] = None
    pincode: Optional[str] = None
    gst_number: Optional[str] = None


@router.get("/users", response_model=list[UserOut])
async def list_users(
    role: Optional[str] = Query(None),
    size: int = Query(200, ge=1, le=1000),
    db: AsyncSession = Depends(get_db),
    _: User = Depends(require_admin_or_sales),
):
    query = select(User).order_by(User.created_at.desc()).limit(size)
    if role:
        try:
            query = query.where(User.role == UserRole(role))
        except ValueError:
            pass
    result = await db.execute(query)
    return result.scalars().all()


@router.get("/users/all")
async def list_all_users(
    search: Optional[str] = Query(None),
    role: Optional[str] = Query(None),
    is_active: Optional[bool] = Query(None),
    page: int = Query(1, ge=1),
    size: int = Query(30, ge=1, le=100),
    db: AsyncSession = Depends(get_db),
    _: User = Depends(require_admin),
):
    """Admin-only: list every user across all roles with status and security info."""
    from sqlalchemy import or_, func as sqlfunc
    query = select(User)
    if search:
        like = f"%{search}%"
        query = query.where(or_(
            User.full_name.ilike(like),
            User.email.ilike(like),
            User.phone.ilike(like),
        ))
    if role:
        try:
            query = query.where(User.role == UserRole(role))
        except ValueError:
            pass
    if is_active is not None:
        query = query.where(User.is_active == is_active)
    query = query.order_by(User.created_at.desc())
    total = (await db.execute(select(sqlfunc.count()).select_from(query.subquery()))).scalar_one()
    result = await db.execute(query.offset((page - 1) * size).limit(size))
    users = result.scalars().all()
    return {
        "items": [
            {
                "id": u.id,
                "full_name": u.full_name,
                "email": u.email,
                "phone": u.phone,
                "role": u.role.value if u.role else None,
                "is_active": u.is_active,
                "is_verified": u.is_verified,
                "department": u.department,
                "designation": u.designation,
                "last_login": u.last_login,
                "failed_login_count": u.failed_login_count,
                "locked_until": u.locked_until,
                "created_at": u.created_at,
                "data_scope": u.data_scope,
            }
            for u in users
        ],
        "total": total, "page": page, "size": size, "pages": -(-total // size),
    }


@router.patch("/users/{user_id}/set-active")
async def set_user_active(
    user_id: int,
    body: dict,
    db: AsyncSession = Depends(get_db),
    current_admin: User = Depends(require_admin),
):
    """Admin-only: explicitly enable or disable a user account."""
    if current_admin.id == user_id:
        raise HTTPException(status_code=400, detail="Cannot change your own account status")
    result = await db.execute(select(User).where(User.id == user_id))
    user = result.scalar_one_or_none()
    if not user:
        raise HTTPException(status_code=404, detail="User not found")
    user.is_active = bool(body.get("is_active", True))
    if user.is_active:
        user.failed_login_count = 0
        user.locked_until = None
    await db.flush()
    return {"id": user_id, "is_active": user.is_active, "full_name": user.full_name}


@router.patch("/users/{user_id}/unlock")
async def unlock_user(
    user_id: int,
    db: AsyncSession = Depends(get_db),
    _: User = Depends(require_admin),
):
    """Admin-only: clear login lockout on a user."""
    result = await db.execute(select(User).where(User.id == user_id))
    user = result.scalar_one_or_none()
    if not user:
        raise HTTPException(status_code=404, detail="User not found")
    user.failed_login_count = 0
    user.locked_until = None
    await db.flush()
    return {"message": f"{user.full_name} unlocked"}


@router.post("/users", response_model=UserOut, status_code=201)
async def create_customer(
    payload: CustomerCreate,
    db: AsyncSession = Depends(get_db),
    _: User = Depends(require_admin_or_sales),
):
    existing = await db.execute(select(User).where(User.email == payload.email))
    if existing.scalar_one_or_none():
        raise HTTPException(status_code=400, detail="Email already registered")
    import secrets
    temp_password = secrets.token_urlsafe(12)
    user = User(
        full_name=payload.full_name,
        email=payload.email,
        phone=payload.phone,
        address=payload.address,
        address_line2=payload.address_line2,
        city=payload.city,
        state=payload.state,
        pincode=payload.pincode,
        gst_number=payload.gst_number,
        role=UserRole.customer,
        hashed_password=get_password_hash(temp_password),
        is_verified=True,
    )
    db.add(user)
    await db.flush()
    await db.refresh(user)
    return user


@router.patch("/users/{user_id}", response_model=UserOut)
async def update_customer(
    user_id: int,
    payload: UserUpdate,
    db: AsyncSession = Depends(get_db),
    _: User = Depends(require_admin_or_sales),
):
    result = await db.execute(select(User).where(User.id == user_id))
    user = result.scalar_one_or_none()
    if not user:
        raise HTTPException(status_code=404, detail="User not found")
    for field, val in payload.model_dump(exclude_unset=True).items():
        setattr(user, field, val)
    await db.flush()
    await db.refresh(user)
    return user


@router.patch("/users/{user_id}/toggle-active")
async def toggle_user_active(
    user_id: int,
    db: AsyncSession = Depends(get_db),
    _: User = Depends(require_admin),
):
    result = await db.execute(select(User).where(User.id == user_id))
    user = result.scalar_one_or_none()
    if not user:
        from fastapi import HTTPException
        raise HTTPException(status_code=404, detail="User not found")
    user.is_active = not user.is_active
    await db.flush()
    return {"id": user_id, "is_active": user.is_active}


# ── User-Role Assignment ───────────────────────────────────────────────────────

class AssignRolePayload(BaseModel):
    role_id: int


@router.get("/users/{user_id}/roles")
async def get_user_roles(
    user_id: int,
    db: AsyncSession = Depends(get_db),
    _: User = Depends(require_admin),
):
    result = await db.execute(
        select(UserRoleModel).options(selectinload(UserRoleModel.role))
        .where(UserRoleModel.user_id == user_id)
    )
    return [
        {"role_id": ur.role_id, "role_name": ur.role.name, "role_slug": ur.role.slug, "assigned_at": ur.assigned_at}
        for ur in result.scalars().all()
    ]


@router.post("/users/{user_id}/roles", status_code=201)
async def assign_user_role(
    user_id: int,
    payload: AssignRolePayload,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_admin),
):
    user_result = await db.execute(select(User).where(User.id == user_id))
    if not user_result.scalar_one_or_none():
        raise HTTPException(status_code=404, detail="User not found")

    role_result = await db.execute(select(Role).where(Role.id == payload.role_id))
    if not role_result.scalar_one_or_none():
        raise HTTPException(status_code=404, detail="Role not found")

    existing = await db.execute(
        select(UserRoleModel).where(UserRoleModel.user_id == user_id, UserRoleModel.role_id == payload.role_id)
    )
    if existing.scalar_one_or_none():
        raise HTTPException(status_code=400, detail="Role already assigned to this user")

    db.add(UserRoleModel(user_id=user_id, role_id=payload.role_id, assigned_by=current_user.id))
    await db.flush()
    return {"message": "Role assigned successfully"}


@router.delete("/users/{user_id}/roles/{role_id}", status_code=204)
async def remove_user_role(
    user_id: int,
    role_id: int,
    db: AsyncSession = Depends(get_db),
    _: User = Depends(require_admin),
):
    result = await db.execute(
        select(UserRoleModel).where(UserRoleModel.user_id == user_id, UserRoleModel.role_id == role_id)
    )
    ur = result.scalar_one_or_none()
    if not ur:
        raise HTTPException(status_code=404, detail="Role assignment not found")
    await db.delete(ur)
    await db.flush()


@router.get("/users/me/permissions")
async def get_my_permissions(
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    perms = await get_user_permissions(current_user, db)
    return {"permissions": sorted(perms) if "*" not in perms else ["*"]}


# ── Activity Summary ───────────────────────────────────────────────────────────

@router.get("/users/activity-summary")
async def user_activity_summary(
    db: AsyncSession = Depends(get_db),
    _: User = Depends(require_admin),
):
    result = await db.execute(
        select(
            User.id, User.full_name, User.email, User.role,
            User.last_login, User.failed_login_count, User.is_active,
        ).where(User.role != UserRole.customer).order_by(User.last_login.desc().nullslast())
    )
    rows = result.all()
    return [
        {
            "id": r.id, "full_name": r.full_name, "email": r.email,
            "role": r.role, "last_login": r.last_login,
            "failed_login_count": r.failed_login_count, "is_active": r.is_active,
        }
        for r in rows
    ]


@router.get("/users/active-sessions")
async def active_sessions(
    db: AsyncSession = Depends(get_db),
    _: User = Depends(require_admin),
):
    threshold = datetime.now(timezone.utc) - timedelta(minutes=30)
    result = await db.execute(
        select(User.id, User.full_name, User.email, User.role, User.last_login)
        .where(User.last_login >= threshold)
        .order_by(User.last_login.desc())
    )
    rows = result.all()
    return [{"id": r.id, "full_name": r.full_name, "email": r.email, "role": r.role, "last_login": r.last_login} for r in rows]


# ── Failed Notifications ─────────────────────────────────────────────────────

from app.models.failed_notification import FailedNotification


@router.get("/notifications/failed")
async def list_failed_notifications(
    page: int = Query(1, ge=1),
    size: int = Query(20, ge=1, le=100),
    resolved: Optional[bool] = None,
    db: AsyncSession = Depends(get_db),
    _: User = Depends(require_admin),
):
    query = select(FailedNotification)
    if resolved is not None:
        query = query.where(FailedNotification.resolved == resolved)
    query = query.order_by(FailedNotification.created_at.desc())
    total = (await db.execute(select(func.count()).select_from(query.subquery()))).scalar_one()
    result = await db.execute(query.offset((page - 1) * size).limit(size))
    items = result.scalars().all()
    return {
        "items": [
            {
                "id": n.id, "task_name": n.task_name, "channel": n.channel,
                "recipient": n.recipient, "subject": n.subject, "error": n.error,
                "retry_count": n.retry_count, "resolved": n.resolved,
                "created_at": n.created_at,
            }
            for n in items
        ],
        "total": total, "page": page, "size": size, "pages": -(-total // size),
    }


@router.patch("/notifications/failed/{notification_id}/resolve")
async def resolve_failed_notification(
    notification_id: int,
    db: AsyncSession = Depends(get_db),
    _: User = Depends(require_admin),
):
    result = await db.execute(select(FailedNotification).where(FailedNotification.id == notification_id))
    notif = result.scalar_one_or_none()
    if not notif:
        raise HTTPException(status_code=404, detail="Notification not found")
    notif.resolved = True
    notif.resolved_at = datetime.now(timezone.utc)
    await db.flush()
    return {"message": "Marked as resolved"}


# ── Audit Log ────────────────────────────────────────────────────────────────

@router.get("/audit-logs")
async def list_audit_logs(
    page: int = Query(1, ge=1),
    size: int = Query(50, ge=1, le=200),
    user_id: Optional[int] = Query(None, description="Filter by actor user ID"),
    entity_type: Optional[str] = Query(None, description="e.g. order, quotation, invoice"),
    entity_id: Optional[int] = Query(None),
    action: Optional[str] = Query(None, description="e.g. order.created, quotation.approved"),
    date_from: Optional[datetime] = Query(None),
    date_to: Optional[datetime] = Query(None),
    db: AsyncSession = Depends(get_db),
    _: User = Depends(require_admin),
):
    """Paginated audit log with flexible filters. Admin only."""
    query = select(AuditLog).order_by(AuditLog.created_at.desc())
    if user_id:
        query = query.where(AuditLog.user_id == user_id)
    if entity_type:
        query = query.where(AuditLog.entity_type == entity_type)
    if entity_id:
        query = query.where(AuditLog.entity_id == entity_id)
    if action:
        query = query.where(AuditLog.action.ilike(f"%{action}%"))
    if date_from:
        query = query.where(AuditLog.created_at >= date_from)
    if date_to:
        query = query.where(AuditLog.created_at <= date_to)

    total = (await db.execute(select(func.count()).select_from(query.subquery()))).scalar_one()
    result = await db.execute(query.offset((page - 1) * size).limit(size))
    items = result.scalars().all()
    return {
        "items": [
            {
                "id": e.id,
                "user_id": e.user_id,
                "action": e.action,
                "entity_type": e.entity_type,
                "entity_id": e.entity_id,
                "detail": e.detail,
                "ip_address": e.ip_address,
                "created_at": e.created_at,
            }
            for e in items
        ],
        "total": total,
        "page": page,
        "size": size,
        "pages": -(-total // size),
    }


@router.get("/audit-logs/{entity_type}/{entity_id}")
async def entity_audit_trail(
    entity_type: str,
    entity_id: int,
    db: AsyncSession = Depends(get_db),
    _: User = Depends(require_admin_or_sales),
):
    """Full change history for a specific record (e.g. quotation #42)."""
    result = await db.execute(
        select(AuditLog)
        .where(AuditLog.entity_type == entity_type, AuditLog.entity_id == entity_id)
        .order_by(AuditLog.created_at.asc())
    )
    return result.scalars().all()


# ── Login History ─────────────────────────────────────────────────────────────

@router.get("/users/{user_id}/login-history")
async def user_login_history(
    user_id: int,
    page: int = Query(1, ge=1),
    size: int = Query(20, ge=1, le=100),
    db: AsyncSession = Depends(get_db),
    _: User = Depends(require_admin),
):
    """Last N login events for a user, sourced from the audit log."""
    query = (
        select(AuditLog)
        .where(AuditLog.user_id == user_id, AuditLog.action.in_(["auth.login", "auth.login_failed", "auth.otp_login"]))
        .order_by(AuditLog.created_at.desc())
    )
    total = (await db.execute(select(func.count()).select_from(query.subquery()))).scalar_one()
    result = await db.execute(query.offset((page - 1) * size).limit(size))
    items = result.scalars().all()
    return {
        "items": [
            {
                "action": e.action,
                "ip_address": e.ip_address,
                "detail": e.detail,
                "created_at": e.created_at,
            }
            for e in items
        ],
        "total": total,
        "page": page,
        "size": size,
        "pages": -(-total // size),
    }
