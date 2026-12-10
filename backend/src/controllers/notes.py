import uuid
from collections.abc import Sequence

from sqlalchemy import delete, or_, select
from sqlalchemy.ext.asyncio import AsyncSession

from database.models import Note
from exceptions import NotFoundError
from models.schemas import NoteCreate, NoteUpdate


def _escape_like(value: str) -> str:
    return value.replace("\\", "\\\\").replace("%", "\\%").replace("_", "\\_")


async def create_note(db: AsyncSession, user_id: uuid.UUID, payload: NoteCreate) -> Note:
    note = Note(user_id=user_id, title=payload.title.strip(), content=payload.content)
    db.add(note)
    await db.commit()
    return note


async def list_notes(
    db: AsyncSession,
    user_id: uuid.UUID,
    *,
    search: str | None = None,
    limit: int = 50,
    offset: int = 0,
) -> Sequence[Note]:
    query = select(Note).where(Note.user_id == user_id)
    if search and search.strip():
        pattern = f"%{_escape_like(search.strip())}%"
        query = query.where(
            or_(
                Note.title.ilike(pattern, escape="\\"),
                Note.content.ilike(pattern, escape="\\"),
            )
        )
    query = query.order_by(Note.created_at.desc(), Note.id).limit(limit).offset(offset)
    return (await db.scalars(query)).all()


async def get_note(db: AsyncSession, user_id: uuid.UUID, note_id: uuid.UUID) -> Note:
    note = await db.scalar(
        select(Note).where(Note.id == note_id, Note.user_id == user_id)
    )
    if note is None:
        raise NotFoundError("Note not found")
    return note


async def update_note(
    db: AsyncSession, user_id: uuid.UUID, note_id: uuid.UUID, payload: NoteUpdate
) -> Note:
    note = await get_note(db, user_id, note_id)
    for field, value in payload.model_dump(exclude_unset=True).items():
        setattr(note, field, value.strip() if field == "title" else value)
    await db.commit()
    return note


async def delete_note(db: AsyncSession, user_id: uuid.UUID, note_id: uuid.UUID) -> None:
    await get_note(db, user_id, note_id)
    await db.execute(delete(Note).where(Note.id == note_id, Note.user_id == user_id))
    await db.commit()
