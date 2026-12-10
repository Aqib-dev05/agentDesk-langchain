from fastapi import APIRouter, status

from controllers import auth as auth_controller
from dependencies import CurrentUser, DbSession
from models.schemas import LoginRequest, RefreshRequest, TokenPair, UserCreate, UserRead

router = APIRouter(prefix="/auth", tags=["Auth"])


@router.post("/register", response_model=UserRead, status_code=status.HTTP_201_CREATED)
async def register(payload: UserCreate, db: DbSession):
    return await auth_controller.register(db, payload)


@router.post("/login", response_model=TokenPair)
async def login(payload: LoginRequest, db: DbSession):
    return await auth_controller.login(db, payload)


@router.post("/refresh", response_model=TokenPair)
async def refresh(payload: RefreshRequest, db: DbSession):
    return await auth_controller.refresh(db, payload.refresh_token)


@router.post("/logout", status_code=status.HTTP_204_NO_CONTENT)
async def logout(user: CurrentUser, db: DbSession):
    """Invalidate every access/refresh token issued to this user."""
    await auth_controller.logout_everywhere(db, user.id)
