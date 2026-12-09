from sqlalchemy.ext.asyncio import AsyncSession


async def create_user(db: AsyncSession, payload):
    # TODO: Implement user creation.
    return {"message": "User controller placeholder"}
