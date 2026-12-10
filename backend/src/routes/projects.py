from typing import Annotated
from uuid import UUID

from fastapi import APIRouter, Query, status

from controllers import projects as project_controller
from dependencies import CurrentUser, DbSession
from models.schemas import ProjectCreate, ProjectRead, ProjectStatus, ProjectUpdate

router = APIRouter(prefix="/projects", tags=["Projects"])


@router.post("/", response_model=ProjectRead, status_code=status.HTTP_201_CREATED)
async def create_project(payload: ProjectCreate, user: CurrentUser, db: DbSession):
    return await project_controller.create_project(db, user.id, payload)


@router.get("/", response_model=list[ProjectRead])
async def list_projects(
    user: CurrentUser,
    db: DbSession,
    status_filter: Annotated[ProjectStatus | None, Query(alias="status")] = None,
    limit: Annotated[int, Query(ge=1, le=100)] = 50,
    offset: Annotated[int, Query(ge=0)] = 0,
):
    return await project_controller.list_projects(
        db, user.id, status=status_filter, limit=limit, offset=offset
    )


@router.get("/{project_id}", response_model=ProjectRead)
async def get_project(project_id: UUID, user: CurrentUser, db: DbSession):
    return await project_controller.get_project(db, user.id, project_id)


@router.patch("/{project_id}", response_model=ProjectRead)
async def update_project(
    project_id: UUID, payload: ProjectUpdate, user: CurrentUser, db: DbSession
):
    return await project_controller.update_project(db, user.id, project_id, payload)


@router.delete("/{project_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_project(project_id: UUID, user: CurrentUser, db: DbSession):
    await project_controller.delete_project(db, user.id, project_id)
