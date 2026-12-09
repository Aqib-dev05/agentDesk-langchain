from sqlalchemy.ext.asyncio import AsyncSession


async def create_project(db: AsyncSession, payload):
    # TODO: Implement project creation.
    return {"message": "Project controller placeholder"}


async def list_projects(db: AsyncSession):
    # TODO: Implement project listing.
    return {"message": "Project list controller placeholder"}
