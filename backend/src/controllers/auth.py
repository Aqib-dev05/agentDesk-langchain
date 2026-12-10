import uuid

from sqlalchemy import select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.ext.asyncio import AsyncSession

from database.models import User
from exceptions import AuthenticationError, ConflictError
from models.schemas import LoginRequest, TokenPair, UserCreate
from security import create_token, decode_token, hash_password, verify_password


def _normalize_email(email: str) -> str:
    return email.strip().lower()


def issue_tokens(user: User) -> TokenPair:
    return TokenPair(
        access_token=create_token(user.id, user.token_version, "access"),
        refresh_token=create_token(user.id, user.token_version, "refresh"),
    )


async def register(db: AsyncSession, payload: UserCreate) -> User:
    email = _normalize_email(payload.email)

    existing = await db.scalar(select(User.id).where(User.email == email))
    if existing is not None:
        raise ConflictError("Email is already registered")

    user = User(
        email=email,
        password_hash=await hash_password(payload.password),
        display_name=payload.display_name.strip(),
    )
    db.add(user)
    try:
        await db.commit()
    except IntegrityError as exc:  # concurrent registration of the same email
        await db.rollback()
        raise ConflictError("Email is already registered") from exc
    return user


async def login(db: AsyncSession, payload: LoginRequest) -> TokenPair:
    user = await db.scalar(
        select(User).where(User.email == _normalize_email(payload.email))
    )
    # Always run a bcrypt check (even for unknown emails) so response time does
    # not reveal which emails exist.
    valid = await verify_password(
        payload.password, user.password_hash if user else None
    )
    if user is None or not valid:
        raise AuthenticationError("Incorrect email or password")
    return issue_tokens(user)


async def refresh(db: AsyncSession, refresh_token: str) -> TokenPair:
    payload = decode_token(refresh_token, "refresh")
    user = await db.get(User, payload.user_id)
    if user is None or user.token_version != payload.version:
        raise AuthenticationError("Invalid or expired token")
    return issue_tokens(user)


async def logout_everywhere(db: AsyncSession, user_id: uuid.UUID) -> None:
    user = await db.get(User, user_id)
    if user is not None:
        user.token_version += 1
        await db.commit()
