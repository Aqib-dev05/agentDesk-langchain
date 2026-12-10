import uuid

from sqlalchemy import delete
from sqlalchemy.ext.asyncio import AsyncSession

from controllers.auth import issue_tokens
from database.models import User
from exceptions import AuthenticationError, NotFoundError
from models.schemas import PasswordChange, TokenPair, UserUpdate
from security import hash_password, verify_password


async def get_user(db: AsyncSession, user_id: uuid.UUID) -> User:
    user = await db.get(User, user_id)
    if user is None:
        raise NotFoundError("User not found")
    return user


async def update_profile(
    db: AsyncSession, user_id: uuid.UUID, payload: UserUpdate
) -> User:
    user = await get_user(db, user_id)
    changes = payload.model_dump(exclude_unset=True)
    if "display_name" in changes:
        user.display_name = changes["display_name"].strip()
    await db.commit()
    return user


async def change_password(
    db: AsyncSession, user_id: uuid.UUID, payload: PasswordChange
) -> TokenPair:
    user = await get_user(db, user_id)
    if not await verify_password(payload.current_password, user.password_hash):
        raise AuthenticationError("Current password is incorrect")

    user.password_hash = await hash_password(payload.new_password)
    # Invalidate every existing session, then hand the caller a fresh pair.
    user.token_version += 1
    await db.commit()
    return issue_tokens(user)


async def delete_user(db: AsyncSession, user_id: uuid.UUID) -> None:
    # Core DELETE: the database's ON DELETE CASCADE removes projects/tasks/notes,
    # and we avoid lazy-loading relationships on an async session.
    await db.execute(delete(User).where(User.id == user_id))
    await db.commit()
