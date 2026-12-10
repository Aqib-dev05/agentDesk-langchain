from fastapi import APIRouter, status

from controllers import users as user_controller
from dependencies import CurrentUser, DbSession
from models.schemas import PasswordChange, TokenPair, UserRead, UserUpdate

router = APIRouter(prefix="/users", tags=["Users"])


@router.get("/me", response_model=UserRead)
async def read_me(user: CurrentUser):
    return user


@router.patch("/me", response_model=UserRead)
async def update_me(payload: UserUpdate, user: CurrentUser, db: DbSession):
    return await user_controller.update_profile(db, user.id, payload)


@router.post("/me/password", response_model=TokenPair)
async def change_password(payload: PasswordChange, user: CurrentUser, db: DbSession):
    """Changes the password, signs out all other sessions and returns new tokens."""
    return await user_controller.change_password(db, user.id, payload)


@router.delete("/me", status_code=status.HTTP_204_NO_CONTENT)
async def delete_me(user: CurrentUser, db: DbSession):
    await user_controller.delete_user(db, user.id)
