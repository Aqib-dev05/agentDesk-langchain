from collections.abc import AsyncGenerator
from typing import Annotated

from fastapi import Depends, Request
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from sqlalchemy.ext.asyncio import AsyncSession

from database.connection import SessionLocal
from database.models import User
from exceptions import AuthenticationError, ServiceUnavailableError
from security import decode_token

bearer_scheme = HTTPBearer(auto_error=False, description="Access token from /auth/login")


async def get_db() -> AsyncGenerator[AsyncSession, None]:
    async with SessionLocal() as session:
        yield session


DbSession = Annotated[AsyncSession, Depends(get_db)]


async def get_current_user(
    credentials: Annotated[HTTPAuthorizationCredentials | None, Depends(bearer_scheme)],
    db: DbSession,
) -> User:
    if credentials is None:
        raise AuthenticationError("Not authenticated")

    payload = decode_token(credentials.credentials, "access")
    user = await db.get(User, payload.user_id)
    # token_version mismatch means the user logged out everywhere or changed password.
    if user is None or user.token_version != payload.version:
        raise AuthenticationError("Invalid or expired token")
    return user


CurrentUser = Annotated[User, Depends(get_current_user)]


async def get_agent(request: Request):
    agent = getattr(request.app.state, "agent", None)
    if agent is None:
        raise ServiceUnavailableError(
            "The AI agent is not configured. Set GEMINI_API_KEY and LC_MODEL."
        )
    return agent
