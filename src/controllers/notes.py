from sqlalchemy.ext.asyncio import AsyncSession


async def create_note(db: AsyncSession, payload):
    # TODO: Implement note creation.
    return {"message": "Note controller placeholder"}


async def list_notes(db: AsyncSession):
    # TODO: Implement note listing.
    return {"message": "Note list controller placeholder"}
