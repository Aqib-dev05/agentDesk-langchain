import asyncio
import base64
import hashlib
import uuid
from dataclasses import dataclass
from datetime import datetime, timedelta, timezone
from typing import Literal

import bcrypt
import jwt

from config import settings
from exceptions import AuthenticationError

TokenType = Literal["access", "refresh"]

_REQUIRED_CLAIMS = ["exp", "iat", "sub", "type", "ver"]


# --------------------------------------------------------------------------- #
# Passwords
# --------------------------------------------------------------------------- #
def _prehash(password: str) -> bytes:
    # bcrypt only looks at the first 72 bytes (and newer versions reject longer
    # input), so hash to a fixed-size, NUL-free value first.
    return base64.b64encode(hashlib.sha256(password.encode("utf-8")).digest())


def _hash_sync(password: str) -> str:
    return bcrypt.hashpw(_prehash(password), bcrypt.gensalt(rounds=12)).decode("utf-8")


def _verify_sync(password: str, password_hash: str) -> bool:
    try:
        return bcrypt.checkpw(_prehash(password), password_hash.encode("utf-8"))
    except ValueError:
        return False


# Used to spend the same time on unknown emails as on wrong passwords.
_DUMMY_HASH = _hash_sync("agentdesk-timing-equalizer")


async def hash_password(password: str) -> str:
    # bcrypt is CPU bound; keep it off the event loop.
    return await asyncio.to_thread(_hash_sync, password)


async def verify_password(password: str, password_hash: str | None) -> bool:
    """Verify a password. Pass None for an unknown user to equalize timing."""
    if password_hash is None:
        await asyncio.to_thread(_verify_sync, password, _DUMMY_HASH)
        return False
    return await asyncio.to_thread(_verify_sync, password, password_hash)


# --------------------------------------------------------------------------- #
# JWT
# --------------------------------------------------------------------------- #
@dataclass(frozen=True)
class TokenPayload:
    user_id: uuid.UUID
    token_type: TokenType
    version: int


def create_token(user_id: uuid.UUID, token_version: int, token_type: TokenType) -> str:
    now = datetime.now(timezone.utc)
    if token_type == "access":
        lifetime = timedelta(minutes=settings.access_token_expire_minutes)
    else:
        lifetime = timedelta(days=settings.refresh_token_expire_days)

    claims = {
        "sub": str(user_id),
        "type": token_type,
        "ver": token_version,
        "iat": now,
        "exp": now + lifetime,
        "jti": uuid.uuid4().hex,
    }
    return jwt.encode(claims, settings.jwt_secret, algorithm=settings.jwt_algorithm)


def decode_token(token: str, expected_type: TokenType) -> TokenPayload:
    invalid = AuthenticationError("Invalid or expired token")
    try:
        claims = jwt.decode(
            token,
            settings.jwt_secret,
            algorithms=[settings.jwt_algorithm],
            options={"require": _REQUIRED_CLAIMS},
        )
        if claims["type"] != expected_type:
            raise invalid
        return TokenPayload(
            user_id=uuid.UUID(claims["sub"]),
            token_type=claims["type"],
            version=int(claims["ver"]),
        )
    except (jwt.PyJWTError, ValueError, TypeError, KeyError) as exc:
        raise invalid from exc
