from fastapi import APIRouter, Depends, HTTPException, Request, status
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select
from datetime import timedelta, datetime, timezone
import random, string
from slowapi import Limiter
from slowapi.util import get_remote_address

limiter = Limiter(key_func=get_remote_address)

from app.core.database import get_db
from app.core.security import (
    verify_password, get_password_hash,
    create_access_token, create_refresh_token, decode_token,
    create_password_reset_token, validate_password_strength,
)
from app.core.config import settings
from app.models.user import User, UserRole
from app.models.audit_log import AuditLog
from app.schemas.user import (
    UserCreate, UserOut, Token, LoginRequest,
    TokenRefresh, OTPRequest, OTPVerify,
)
from app.api.deps import get_current_user, get_user_permissions
from pydantic import BaseModel, EmailStr

router = APIRouter(prefix="/auth", tags=["auth"])


async def _build_token(user: User, db: AsyncSession) -> Token:
    """Build Token response with embedded permissions."""
    perms = await get_user_permissions(user, db)
    user_out = UserOut.model_validate(user)
    user_out.permissions = sorted(perms) if "*" not in perms else ["*"]
    return Token(
        access_token=create_access_token(user.id),
        refresh_token=create_refresh_token(user.id),
        user=user_out,
    )


def _parse_ua(request: Request) -> dict:
    ua = request.headers.get("user-agent", "")
    return {"user_agent": ua[:500]}


@router.post("/register", response_model=UserOut, status_code=status.HTTP_201_CREATED)
@limiter.limit("10/hour")
async def register(request: Request, payload: UserCreate, db: AsyncSession = Depends(get_db)):
    result = await db.execute(select(User).where(User.email == payload.email))
    if result.scalar_one_or_none():
        raise HTTPException(status_code=400, detail="Email already registered")

    user = User(
        full_name=payload.full_name,
        email=payload.email,
        phone=payload.phone,
        hashed_password=get_password_hash(payload.password),
        role=UserRole.customer,
        password_changed_at=datetime.now(timezone.utc),
    )
    db.add(user)
    await db.flush()
    await db.refresh(user)
    return user


@router.post("/login", response_model=Token)
@limiter.limit("20/minute;100/hour")
async def login(payload: LoginRequest, request: Request, db: AsyncSession = Depends(get_db)):
    result = await db.execute(select(User).where(User.email == payload.email))
    user = result.scalar_one_or_none()

    # Account lock check
    if user and user.locked_until and user.locked_until > datetime.now(timezone.utc):
        raise HTTPException(
            status_code=403,
            detail=f"Account locked. Try again after {user.locked_until.strftime('%H:%M UTC')}",
        )

    if not user or not user.hashed_password or not verify_password(payload.password, user.hashed_password):
        if user:
            user.failed_login_count = (user.failed_login_count or 0) + 1
            if user.failed_login_count >= settings.LOGIN_MAX_ATTEMPTS:
                user.locked_until = datetime.now(timezone.utc) + timedelta(minutes=settings.LOGIN_LOCKOUT_MINUTES)
            # Log failed attempt
            db.add(AuditLog(
                user_id=user.id, action="auth.login_failed", entity_type="user",
                entity_id=user.id, ip_address=request.client.host if request.client else None,
                detail={"attempts": user.failed_login_count}, **_parse_ua(request),
            ))
            await db.flush()
        raise HTTPException(status_code=401, detail="Invalid email or password")

    if not user.is_active:
        raise HTTPException(status_code=403, detail="Account is disabled")

    # Successful login — reset counters
    user.failed_login_count = 0
    user.locked_until = None
    user.last_login = datetime.now(timezone.utc)

    db.add(AuditLog(
        user_id=user.id, action="auth.login", entity_type="user",
        entity_id=user.id, ip_address=request.client.host if request.client else None,
        detail={"role": user.role.value}, **_parse_ua(request),
    ))
    await db.flush()

    return await _build_token(user, db)


@router.post("/logout")
async def logout(
    request: Request,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    db.add(AuditLog(
        user_id=current_user.id, action="auth.logout", entity_type="user",
        entity_id=current_user.id, ip_address=request.client.host if request.client else None,
        detail={}, **_parse_ua(request),
    ))
    await db.flush()
    return {"message": "Logged out successfully"}


@router.post("/refresh", response_model=Token)
async def refresh_token(payload: TokenRefresh, db: AsyncSession = Depends(get_db)):
    try:
        data = decode_token(payload.refresh_token)
        if data.get("type") != "refresh":
            raise HTTPException(status_code=401, detail="Invalid token type")
        user_id = int(data["sub"])
    except Exception:
        raise HTTPException(status_code=401, detail="Invalid refresh token")

    result = await db.execute(select(User).where(User.id == user_id))
    user = result.scalar_one_or_none()
    if not user or not user.is_active:
        raise HTTPException(status_code=401, detail="User not found")

    return await _build_token(user, db)


class ForgotPasswordRequest(BaseModel):
    email: EmailStr


class ResetPasswordRequest(BaseModel):
    token: str
    new_password: str


@router.post("/forgot-password")
@limiter.limit("5/hour")
async def forgot_password(request: Request, payload: ForgotPasswordRequest, db: AsyncSession = Depends(get_db)):
    result = await db.execute(select(User).where(User.email == payload.email))
    user = result.scalar_one_or_none()
    # Always return success to avoid email enumeration
    if user and user.is_active:
        reset_token = create_password_reset_token(user.id)
        try:
            from app.workers.notifications import send_password_reset_email
            send_password_reset_email.delay(user.email, user.full_name, reset_token)
        except Exception:
            pass  # Celery not running — log silently in dev
    return {"message": "If that email exists, a reset link has been sent"}


@router.post("/reset-password")
async def reset_password(payload: ResetPasswordRequest, db: AsyncSession = Depends(get_db)):
    try:
        data = decode_token(payload.token)
        if data.get("type") != "password_reset":
            raise HTTPException(status_code=400, detail="Invalid reset token")
        user_id = int(data["sub"])
    except Exception:
        raise HTTPException(status_code=400, detail="Invalid or expired reset token")

    try:
        validate_password_strength(payload.new_password)
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))

    result = await db.execute(select(User).where(User.id == user_id))
    user = result.scalar_one_or_none()
    if not user or not user.is_active:
        raise HTTPException(status_code=404, detail="User not found")

    user.hashed_password = get_password_hash(payload.new_password)
    user.password_changed_at = datetime.now(timezone.utc)
    user.failed_login_count = 0
    user.locked_until = None
    await db.flush()
    return {"message": "Password reset successfully"}


@router.post("/otp/send")
@limiter.limit("5/hour")
async def send_otp(request: Request, payload: OTPRequest, db: AsyncSession = Depends(get_db)):
    result = await db.execute(select(User).where(User.phone == payload.phone))
    user = result.scalar_one_or_none()
    if not user:
        raise HTTPException(status_code=404, detail="Phone number not found")

    otp = "".join(random.choices(string.digits, k=6))
    user.otp = otp
    user.otp_expires_at = datetime.now(timezone.utc) + timedelta(minutes=10)
    await db.flush()

    try:
        from app.workers.notifications import send_sms
        message = f"Your LuxBath verification code is {otp}. Valid for 10 minutes."
        send_sms.delay(payload.phone, message)
    except Exception:
        pass  # Celery not running in dev — OTP still stored in DB

    return {"message": "OTP sent successfully"}


@router.post("/otp/verify", response_model=Token)
async def verify_otp(payload: OTPVerify, db: AsyncSession = Depends(get_db)):
    result = await db.execute(select(User).where(User.phone == payload.phone))
    user = result.scalar_one_or_none()
    if not user or user.otp != payload.otp:
        raise HTTPException(status_code=400, detail="Invalid OTP")
    if user.otp_expires_at and user.otp_expires_at < datetime.now(timezone.utc):
        raise HTTPException(status_code=400, detail="OTP expired")

    user.otp = None
    user.otp_expires_at = None
    user.is_verified = True
    user.last_login = datetime.now(timezone.utc)

    return await _build_token(user, db)
