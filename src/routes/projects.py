from fastapi import APIRouter, Depends
from sqlalchemy.ext.asyncio import AsyncSession

from src.controllers import projects as project_controller
from src.dependencies import get_db
from src.models.schemas import ProjectCreate

router = APIRouter(prefix="/projects", tags=["Projects"])


@router.post("/")
async def create_project(payload: ProjectCreate, db: AsyncSession = Depends(get_db)):
    return await project_controller.create_project(db, payload)


@router.get("/")
async def list_projects(db: AsyncSession = Depends(get_db)):
    return await project_controller.list_projects(db)
