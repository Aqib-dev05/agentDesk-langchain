from fastapi import APIRouter, Depends
from sqlalchemy.ext.asyncio import AsyncSession

from controllers import projects as project_controller
from dependencies import get_db
from models.schemas import ProjectCreate

router = APIRouter(prefix="/projects", tags=["Projects"])


@router.post("/")
async def create_project(payload: ProjectCreate, db: AsyncSession = Depends(get_db)):
    return await project_controller.create_project(db, payload)


@router.get("/")
async def list_projects(db: AsyncSession = Depends(get_db)):
    return await project_controller.list_projects(db)
