from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, func
from sqlalchemy.orm import selectinload
from typing import Optional
from pydantic import BaseModel
import re

from app.core.database import get_db
from app.api.deps import get_current_user, require_permission, get_user_permissions
from app.models.user import User
from app.models.rbac import Role, RolePermission, UserRole as UserRoleModel, MODULES

router = APIRouter(prefix="/roles", tags=["roles"])


# ── Schemas ──────────────────────────────────────────────────────────────────

class PermissionMatrix(BaseModel):
    module: str
    can_view: bool = False
    can_create: bool = False
    can_edit: bool = False
    can_delete: bool = False
    can_approve: bool = False
    can_export: bool = False
    can_print: bool = False
    can_share: bool = False


class RoleCreate(BaseModel):
    name: str
    description: Optional[str] = None
    permissions: list[PermissionMatrix] = []


class RoleUpdate(BaseModel):
    name: Optional[str] = None
    description: Optional[str] = None


class RoleOut(BaseModel):
    id: int
    name: str
    slug: str
    description: Optional[str]
    is_system: bool
    permissions: list[PermissionMatrix] = []
    user_count: int = 0

    model_config = {"from_attributes": True}


def _slugify(name: str) -> str:
    return re.sub(r"[^a-z0-9]+", "_", name.lower()).strip("_")


# ── Endpoints ─────────────────────────────────────────────────────────────────

@router.get("", response_model=list[RoleOut])
async def list_roles(
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    perms = await get_user_permissions(current_user, db)
    if "*" not in perms and "Roles.view" not in perms:
        raise HTTPException(status_code=403, detail="Missing permission: Roles.view")

    result = await db.execute(
        select(Role).options(selectinload(Role.permissions)).order_by(Role.name)
    )
    roles = result.scalars().all()
    out = []
    for role in roles:
        count = (await db.execute(
            select(func.count(UserRoleModel.id)).where(UserRoleModel.role_id == role.id)
        )).scalar_one()
        out.append(RoleOut(
            id=role.id, name=role.name, slug=role.slug,
            description=role.description, is_system=role.is_system,
            permissions=[PermissionMatrix(**{
                "module": p.module, "can_view": p.can_view, "can_create": p.can_create,
                "can_edit": p.can_edit, "can_delete": p.can_delete, "can_approve": p.can_approve,
                "can_export": p.can_export, "can_print": p.can_print, "can_share": p.can_share,
            }) for p in role.permissions],
            user_count=count,
        ))
    return out


@router.post("", response_model=RoleOut, status_code=201)
async def create_role(
    payload: RoleCreate,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_permission("Roles", "create")),
):
    slug = _slugify(payload.name)
    existing = await db.execute(select(Role).where(Role.slug == slug))
    if existing.scalar_one_or_none():
        raise HTTPException(status_code=400, detail="A role with this name already exists")

    role = Role(name=payload.name, slug=slug, description=payload.description, is_system=False)
    db.add(role)
    await db.flush()

    for pm in payload.permissions:
        if pm.module not in MODULES:
            continue
        rp = RolePermission(role_id=role.id, **pm.model_dump())
        db.add(rp)

    await db.flush()
    await db.refresh(role, ["permissions"])
    return RoleOut(
        id=role.id, name=role.name, slug=role.slug,
        description=role.description, is_system=role.is_system,
        permissions=[PermissionMatrix(**{
            "module": p.module, "can_view": p.can_view, "can_create": p.can_create,
            "can_edit": p.can_edit, "can_delete": p.can_delete, "can_approve": p.can_approve,
            "can_export": p.can_export, "can_print": p.can_print, "can_share": p.can_share,
        }) for p in role.permissions],
        user_count=0,
    )


@router.get("/{role_id}", response_model=RoleOut)
async def get_role(
    role_id: int,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    perms = await get_user_permissions(current_user, db)
    if "*" not in perms and "Roles.view" not in perms:
        raise HTTPException(status_code=403, detail="Missing permission: Roles.view")

    result = await db.execute(
        select(Role).options(selectinload(Role.permissions)).where(Role.id == role_id)
    )
    role = result.scalar_one_or_none()
    if not role:
        raise HTTPException(status_code=404, detail="Role not found")

    count = (await db.execute(
        select(func.count(UserRoleModel.id)).where(UserRoleModel.role_id == role.id)
    )).scalar_one()

    return RoleOut(
        id=role.id, name=role.name, slug=role.slug,
        description=role.description, is_system=role.is_system,
        permissions=[PermissionMatrix(**{
            "module": p.module, "can_view": p.can_view, "can_create": p.can_create,
            "can_edit": p.can_edit, "can_delete": p.can_delete, "can_approve": p.can_approve,
            "can_export": p.can_export, "can_print": p.can_print, "can_share": p.can_share,
        }) for p in role.permissions],
        user_count=count,
    )


@router.put("/{role_id}", response_model=RoleOut)
async def update_role(
    role_id: int,
    payload: RoleUpdate,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_permission("Roles", "edit")),
):
    result = await db.execute(
        select(Role).options(selectinload(Role.permissions)).where(Role.id == role_id)
    )
    role = result.scalar_one_or_none()
    if not role:
        raise HTTPException(status_code=404, detail="Role not found")

    if payload.name is not None:
        role.name = payload.name
        role.slug = _slugify(payload.name)
    if payload.description is not None:
        role.description = payload.description

    await db.flush()
    count = (await db.execute(
        select(func.count(UserRoleModel.id)).where(UserRoleModel.role_id == role.id)
    )).scalar_one()
    return RoleOut(
        id=role.id, name=role.name, slug=role.slug,
        description=role.description, is_system=role.is_system,
        permissions=[PermissionMatrix(**{
            "module": p.module, "can_view": p.can_view, "can_create": p.can_create,
            "can_edit": p.can_edit, "can_delete": p.can_delete, "can_approve": p.can_approve,
            "can_export": p.can_export, "can_print": p.can_print, "can_share": p.can_share,
        }) for p in role.permissions],
        user_count=count,
    )


@router.delete("/{role_id}", status_code=204)
async def delete_role(
    role_id: int,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_permission("Roles", "delete")),
):
    result = await db.execute(select(Role).where(Role.id == role_id))
    role = result.scalar_one_or_none()
    if not role:
        raise HTTPException(status_code=404, detail="Role not found")
    if role.is_system:
        raise HTTPException(status_code=400, detail="System roles cannot be deleted")
    count = (await db.execute(
        select(func.count(UserRoleModel.id)).where(UserRoleModel.role_id == role.id)
    )).scalar_one()
    if count > 0:
        raise HTTPException(status_code=400, detail=f"Cannot delete role: {count} user(s) assigned")
    await db.delete(role)
    await db.flush()


@router.put("/{role_id}/permissions", response_model=list[PermissionMatrix])
async def update_permissions(
    role_id: int,
    permissions: list[PermissionMatrix],
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_permission("Roles", "edit")),
):
    result = await db.execute(select(Role).where(Role.id == role_id))
    if not result.scalar_one_or_none():
        raise HTTPException(status_code=404, detail="Role not found")

    # Delete existing permissions for this role then re-insert
    existing = await db.execute(select(RolePermission).where(RolePermission.role_id == role_id))
    for p in existing.scalars().all():
        await db.delete(p)
    await db.flush()

    result_perms = []
    for pm in permissions:
        if pm.module not in MODULES:
            continue
        rp = RolePermission(role_id=role_id, **pm.model_dump())
        db.add(rp)
        result_perms.append(pm)
    await db.flush()
    return result_perms


@router.get("/{role_id}/users")
async def list_role_users(
    role_id: int,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    perms = await get_user_permissions(current_user, db)
    if "*" not in perms and "Roles.view" not in perms:
        raise HTTPException(status_code=403, detail="Missing permission: Roles.view")

    result = await db.execute(
        select(UserRoleModel).options(selectinload(UserRoleModel.role))
        .where(UserRoleModel.role_id == role_id)
    )
    return [{"user_id": ur.user_id, "assigned_at": ur.assigned_at} for ur in result.scalars().all()]
