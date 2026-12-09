from sqlalchemy.ext.asyncio import AsyncSession


async def create_task(db: AsyncSession, payload):
    # TODO: Implement task creation.
    return {"message": "Task controller placeholder"}


async def list_tasks(db: AsyncSession):
    # TODO: Implement task listing.
    return {"message": "Task list controller placeholder"}
