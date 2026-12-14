import uuid
from collections.abc import Sequence

from sqlalchemy import delete, select
from sqlalchemy.ext.asyncio import AsyncSession

from database.models import Project
from exceptions import NotFoundError
from models.schemas import ProjectCreate, ProjectUpdate


async def create_project(
    db: AsyncSession, user_id: uuid.UUID, payload: ProjectCreate
) -> Project:
    project = Project(
        user_id=user_id,
        name=payload.name.strip(),
        description=payload.description,
    )
    db.add(project)
    await db.commit()
    return project


async def list_projects(
    db: AsyncSession,
    user_id: uuid.UUID,
    *,
    status: str | None = None,
    limit: int = 50,
    offset: int = 0,
) -> Sequence[Project]:
    query = select(Project).where(Project.user_id == user_id)
    if status:
        query = query.where(Project.status == status)
    query = query.order_by(Project.created_at.desc(), Project.id).limit(limit).offset(offset)
    return (await db.scalars(query)).all()


async def get_project(
    db: AsyncSession, user_id: uuid.UUID, project_id: uuid.UUID
) -> Project:
    # Scoping by user_id means other users' rows look like "not found".
    project = await db.scalar(
        select(Project).where(Project.id == project_id, Project.user_id == user_id)
    )
    if project is None:
        raise NotFoundError("Project not found")
    return project


async def update_project(
    db: AsyncSession,
    user_id: uuid.UUID,
    project_id: uuid.UUID,
    payload: ProjectUpdate,
) -> Project:
    project = await get_project(db, user_id, project_id)
    for field, value in payload.model_dump(exclude_unset=True).items():
        setattr(project, field, value.strip() if field == "name" else value)
    await db.commit()
    return project


async def delete_project(
    db: AsyncSession, user_id: uuid.UUID, project_id: uuid.UUID
) -> None:
    await get_project(db, user_id, project_id)
    # Tasks survive: tasks.project_id is ON DELETE SET NULL.
    await db.execute(
        delete(Project).where(Project.id == project_id, Project.user_id == user_id)
    )
    await db.commit()


async def delete_projects(
    db: AsyncSession, user_id: uuid.UUID, project_ids: Sequence[uuid.UUID]
) -> list[tuple[uuid.UUID, str]]:
    """Delete every listed project the user owns in one statement.

    Returns (id, name) for the rows actually deleted. Ids that don't exist or
    belong to someone else are silently skipped. Tasks survive because
    tasks.project_id is ON DELETE SET NULL.
    """
    result = await db.execute(
        delete(Project)
        .where(Project.user_id == user_id, Project.id.in_(project_ids))
        .returning(Project.id, Project.name)
    )
    deleted = [(row.id, row.name) for row in result]
    await db.commit()
    return deleted
