"""Data-level access scope helper. Apply to list queries based on user's data_scope."""
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from app.models.user import User, UserRole


async def apply_owner_scope(query, model, current_user: User, db: AsyncSession):
    """
    Filters a SQLAlchemy query based on the user's data_scope.
    The model must have an `assigned_to` column (int FK to users.id).
    """
    if current_user.role == UserRole.admin or current_user.data_scope == "all":
        return query

    if current_user.data_scope == "team":
        team_result = await db.execute(
            select(User.id).where(User.manager_id == current_user.id)
        )
        team_ids = [row[0] for row in team_result.all()] + [current_user.id]
        return query.where(
            (model.assigned_to.in_(team_ids)) | (model.assigned_to.is_(None))
        )

    # "own" — only records assigned to this user or unassigned
    return query.where(
        (model.assigned_to == current_user.id) | (model.assigned_to.is_(None))
    )
