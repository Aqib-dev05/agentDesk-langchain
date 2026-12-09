from fastapi import APIRouter, Depends
from sqlalchemy.ext.asyncio import AsyncSession

from src.controllers import notes as note_controller
from src.dependencies import get_db
from src.models.schemas import NoteCreate

router = APIRouter(prefix="/notes", tags=["Notes"])


@router.post("/")
async def create_note(payload: NoteCreate, db: AsyncSession = Depends(get_db)):
    return await note_controller.create_note(db, payload)


@router.get("/")
async def list_notes(db: AsyncSession = Depends(get_db)):
    return await note_controller.list_notes(db)
