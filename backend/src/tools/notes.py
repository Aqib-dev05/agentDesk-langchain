from langchain.tools import ToolRuntime, tool

from controllers import notes as note_controller
from models.schemas import NoteCreate, NoteRead, NoteUpdate
from tools.common import (
    bulk_delete_result,
    clamp_limit,
    dump,
    dump_many,
    parse_uuid,
    parse_uuid_list,
    run_tool,
)
from tools.context import AgentContext


@tool(parse_docstring=True)
async def create_note(
    runtime: ToolRuntime[AgentContext],
    title: str,
    content: str,
) -> str:
    """Save a new note for the user.

    Args:
        title: Short note title.
        content: Full note text.
    """

    async def op(db, user_id):
        payload = NoteCreate(title=title, content=content)
        return dump(NoteRead, await note_controller.create_note(db, user_id, payload))

    return await run_tool(runtime, op)


@tool(parse_docstring=True)
async def search_notes(
    runtime: ToolRuntime[AgentContext],
    query: str | None = None,
    limit: int = 10,
) -> str:
    """Search the user's notes by text in the title or content, newest first.
    Call without a query to list the most recent notes. Also use this to find note ids.

    Args:
        query: Text to look for. Omit to list recent notes.
        limit: Maximum number of notes to return (1-50).
    """

    async def op(db, user_id):
        notes = await note_controller.list_notes(
            db, user_id, search=query, limit=clamp_limit(limit)
        )
        return dump_many(NoteRead, notes)

    return await run_tool(runtime, op)


@tool(parse_docstring=True)
async def update_note(
    runtime: ToolRuntime[AgentContext],
    note_id: str,
    title: str | None = None,
    content: str | None = None,
) -> str:
    """Edit an existing note. Only the fields you pass are changed.
    The new content replaces the old content, so include the full text you want to keep.

    Args:
        note_id: Id of the note to edit (get it from search_notes).
        title: New title.
        content: New full content.
    """

    async def op(db, user_id):
        changes = {
            key: value
            for key, value in {"title": title, "content": content}.items()
            if value is not None
        }
        note = await note_controller.update_note(
            db, user_id, parse_uuid(note_id, "note_id"), NoteUpdate(**changes)
        )
        return dump(NoteRead, note)

    return await run_tool(runtime, op)


@tool(parse_docstring=True)
async def delete_note(
    runtime: ToolRuntime[AgentContext],
    note_id: str,
) -> str:
    """Permanently delete ONE note. This cannot be undone.
    Only call this when the user clearly asked to delete this specific note.
    If more than one note could match, ask which one they mean first.

    Args:
        note_id: Id of the note to delete (get it from search_notes).
    """

    async def op(db, user_id):
        parsed = parse_uuid(note_id, "note_id")
        note = await note_controller.get_note(db, user_id, parsed)
        title = note.title
        await note_controller.delete_note(db, user_id, parsed)
        return {"deleted": True, "id": str(parsed), "title": title}

    return await run_tool(runtime, op)


@tool(parse_docstring=True)
async def delete_notes(
    runtime: ToolRuntime[AgentContext],
    note_ids: list[str],
) -> str:
    """Permanently delete SEVERAL notes in one call (max 50). This cannot be undone.
    Only call this when the user clearly asked to delete these notes. For a broad
    request like "delete all my old notes", first call search_notes, tell the user
    which notes will be removed and wait for their confirmation. Returns what was
    deleted and which ids were not found.

    Args:
        note_ids: Ids of the notes to delete (get them from search_notes).
    """

    async def op(db, user_id):
        ids = parse_uuid_list(note_ids, "note_ids")
        deleted = await note_controller.delete_notes(db, user_id, ids)
        return bulk_delete_result(ids, deleted, "title")

    return await run_tool(runtime, op)
