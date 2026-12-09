from fastapi import APIRouter, Depends
from sqlalchemy.ext.asyncio import AsyncSession

from src.controllers import tasks as task_controller
from src.dependencies import get_db
from src.models.schemas import TaskCreate

router = APIRouter(prefix="/tasks", tags=["Tasks"])


@router.post("/")
async def create_task(payload: TaskCreate, db: AsyncSession = Depends(get_db)):
    return await task_controller.create_task(db, payload)


@router.get("/")
async def list_tasks(db: AsyncSession = Depends(get_db)):
    return await task_controller.list_tasks(db)
