from typing import Annotated
from uuid import UUID

from fastapi import APIRouter, Query, status

from controllers import notes as note_controller
from dependencies import CurrentUser, DbSession
from models.schemas import NoteCreate, NoteRead, NoteUpdate

router = APIRouter(prefix="/notes", tags=["Notes"])


@router.post("/", response_model=NoteRead, status_code=status.HTTP_201_CREATED)
async def create_note(payload: NoteCreate, user: CurrentUser, db: DbSession):
    return await note_controller.create_note(db, user.id, payload)


@router.get("/", response_model=list[NoteRead])
async def list_notes(
    user: CurrentUser,
    db: DbSession,
    search: Annotated[str | None, Query(max_length=200)] = None,
    limit: Annotated[int, Query(ge=1, le=100)] = 50,
    offset: Annotated[int, Query(ge=0)] = 0,
):
    return await note_controller.list_notes(
        db, user.id, search=search, limit=limit, offset=offset
    )


@router.get("/{note_id}", response_model=NoteRead)
async def get_note(note_id: UUID, user: CurrentUser, db: DbSession):
    return await note_controller.get_note(db, user.id, note_id)


@router.patch("/{note_id}", response_model=NoteRead)
async def update_note(
    note_id: UUID, payload: NoteUpdate, user: CurrentUser, db: DbSession
):
    return await note_controller.update_note(db, user.id, note_id, payload)


@router.delete("/{note_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_note(note_id: UUID, user: CurrentUser, db: DbSession):
    await note_controller.delete_note(db, user.id, note_id)
