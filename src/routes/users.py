from fastapi import APIRouter, Depends
from sqlalchemy.ext.asyncio import AsyncSession

from src.controllers import users as user_controller
from src.dependencies import get_db
from src.models.schemas import UserCreate

router = APIRouter(prefix="/users", tags=["Users"])


@router.post("/")
async def create_user(payload: UserCreate, db: AsyncSession = Depends(get_db)):
    return await user_controller.create_user(db, payload)
