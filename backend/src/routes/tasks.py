from typing import Annotated
from uuid import UUID

from fastapi import APIRouter, Query, status

from controllers import tasks as task_controller
from dependencies import CurrentUser, DbSession
from models.schemas import TaskCreate, TaskPriority, TaskRead, TaskStatus, TaskUpdate

router = APIRouter(prefix="/tasks", tags=["Tasks"])


@router.post("/", response_model=TaskRead, status_code=status.HTTP_201_CREATED)
async def create_task(payload: TaskCreate, user: CurrentUser, db: DbSession):
    return await task_controller.create_task(db, user.id, payload)


@router.get("/", response_model=list[TaskRead])
async def list_tasks(
    user: CurrentUser,
    db: DbSession,
    status_filter: Annotated[TaskStatus | None, Query(alias="status")] = None,
    priority: TaskPriority | None = None,
    project_id: UUID | None = None,
    limit: Annotated[int, Query(ge=1, le=100)] = 50,
    offset: Annotated[int, Query(ge=0)] = 0,
):
    return await task_controller.list_tasks(
        db,
        user.id,
        status=status_filter,
        priority=priority,
        project_id=project_id,
        limit=limit,
        offset=offset,
    )


@router.get("/{task_id}", response_model=TaskRead)
async def get_task(task_id: UUID, user: CurrentUser, db: DbSession):
    return await task_controller.get_task(db, user.id, task_id)


@router.patch("/{task_id}", response_model=TaskRead)
async def update_task(
    task_id: UUID, payload: TaskUpdate, user: CurrentUser, db: DbSession
):
    return await task_controller.update_task(db, user.id, task_id, payload)


@router.delete("/{task_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_task(task_id: UUID, user: CurrentUser, db: DbSession):
    await task_controller.delete_task(db, user.id, task_id)
