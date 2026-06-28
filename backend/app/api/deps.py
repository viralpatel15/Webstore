from fastapi import Depends, HTTPException, status
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
from jose import JWTError
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select
from sqlalchemy.orm import selectinload
from app.core.database import get_db
from app.core.security import decode_token
from app.models.user import User, UserRole
from app.models.rbac import UserRole as UserRoleModel, RolePermission

bearer_scheme = HTTPBearer()


async def get_current_user(
    credentials: HTTPAuthorizationCredentials = Depends(bearer_scheme),
    db: AsyncSession = Depends(get_db),
) -> User:
    token = credentials.credentials
    try:
        payload = decode_token(token)
        if payload.get("type") != "access":
            raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid token type")
        user_id: int = int(payload["sub"])
    except (JWTError, KeyError, ValueError):
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid token")

    result = await db.execute(select(User).where(User.id == user_id))
    user = result.scalar_one_or_none()
    if not user or not user.is_active:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="User not found or inactive")
    return user


def require_roles(*roles: UserRole):
    async def role_checker(current_user: User = Depends(get_current_user)) -> User:
        if current_user.role not in roles:
            raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Insufficient permissions")
        return current_user
    return role_checker


require_admin = require_roles(UserRole.admin)
require_admin_or_sales = require_roles(UserRole.admin, UserRole.sales)
require_engineer = require_roles(UserRole.admin, UserRole.engineer)


async def get_user_permissions(user: User, db: AsyncSession) -> set[str]:
    """Return a set of permission strings like 'Products.view'. Admin gets wildcard {'*'}."""
    if user.role == UserRole.admin:
        return {"*"}
    result = await db.execute(
        select(RolePermission)
        .join(UserRoleModel, UserRoleModel.role_id == RolePermission.role_id)
        .where(UserRoleModel.user_id == user.id)
    )
    perms = result.scalars().all()
    out: set[str] = set()
    for p in perms:
        for action in ("view", "create", "edit", "delete", "approve", "export", "print", "share"):
            if getattr(p, f"can_{action}"):
                out.add(f"{p.module}.{action}")
    return out


def require_permission(module: str, action: str):
    """Fine-grained permission guard. Admin always passes."""
    async def checker(
        current_user: User = Depends(get_current_user),
        db: AsyncSession = Depends(get_db),
    ) -> User:
        perms = await get_user_permissions(current_user, db)
        if "*" in perms or f"{module}.{action}" in perms:
            return current_user
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail=f"Missing permission: {module}.{action}",
        )
    return checker
