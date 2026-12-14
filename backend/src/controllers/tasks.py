import uuid
from collections.abc import Sequence

from sqlalchemy import delete, select
from sqlalchemy.ext.asyncio import AsyncSession

from controllers.projects import get_project
from database.models import Task
from exceptions import NotFoundError
from models.schemas import TaskCreate, TaskUpdate


async def _ensure_project_access(
    db: AsyncSession, user_id: uuid.UUID, project_id: uuid.UUID | None
) -> None:
    if project_id is not None:
        # Raises NotFoundError if the project is missing or belongs to someone else.
        await get_project(db, user_id, project_id)


async def create_task(db: AsyncSession, user_id: uuid.UUID, payload: TaskCreate) -> Task:
    await _ensure_project_access(db, user_id, payload.project_id)
    task = Task(
        user_id=user_id,
        project_id=payload.project_id,
        title=payload.title.strip(),
        description=payload.description,
        priority=payload.priority,
        due_at=payload.due_at,
    )
    db.add(task)
    await db.commit()
    return task


async def list_tasks(
    db: AsyncSession,
    user_id: uuid.UUID,
    *,
    status: str | None = None,
    priority: str | None = None,
    project_id: uuid.UUID | None = None,
    limit: int = 50,
    offset: int = 0,
) -> Sequence[Task]:
    query = select(Task).where(Task.user_id == user_id)
    if status:
        query = query.where(Task.status == status)
    if priority:
        query = query.where(Task.priority == priority)
    if project_id:
        query = query.where(Task.project_id == project_id)
    query = (
        query.order_by(Task.due_at.asc().nulls_last(), Task.created_at.desc(), Task.id)
        .limit(limit)
        .offset(offset)
    )
    return (await db.scalars(query)).all()


async def get_task(db: AsyncSession, user_id: uuid.UUID, task_id: uuid.UUID) -> Task:
    task = await db.scalar(
        select(Task).where(Task.id == task_id, Task.user_id == user_id)
    )
    if task is None:
        raise NotFoundError("Task not found")
    return task


async def update_task(
    db: AsyncSession, user_id: uuid.UUID, task_id: uuid.UUID, payload: TaskUpdate
) -> Task:
    task = await get_task(db, user_id, task_id)
    changes = payload.model_dump(exclude_unset=True)
    if "project_id" in changes:
        await _ensure_project_access(db, user_id, changes["project_id"])
    for field, value in changes.items():
        setattr(task, field, value.strip() if field == "title" else value)
    await db.commit()
    return task


async def delete_task(db: AsyncSession, user_id: uuid.UUID, task_id: uuid.UUID) -> None:
    await get_task(db, user_id, task_id)
    await db.execute(delete(Task).where(Task.id == task_id, Task.user_id == user_id))
    await db.commit()


async def delete_tasks(
    db: AsyncSession, user_id: uuid.UUID, task_ids: Sequence[uuid.UUID]
) -> list[tuple[uuid.UUID, str]]:
    """Delete every listed task the user owns in one statement.

    Returns (id, title) for the rows actually deleted. Ids that don't exist or
    belong to someone else are silently skipped, so callers can diff the result.
    """
    result = await db.execute(
        delete(Task)
        .where(Task.user_id == user_id, Task.id.in_(task_ids))
        .returning(Task.id, Task.title)
    )
    deleted = [(row.id, row.title) for row in result]
    await db.commit()
    return deleted
