from typing import Annotated

from fastapi import Depends
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.database import get_db
from app.models.user import User
from app.services.auth_service import AuthService
from app.services.goal_service import GoalService

bearer = HTTPBearer(auto_error=False)
DbSession = Annotated[AsyncSession, Depends(get_db)]


def get_auth_service(db: DbSession) -> AuthService:
    return AuthService(db)


Auth = Annotated[AuthService, Depends(get_auth_service)]


async def get_current_user(auth: Auth, creds: Annotated[HTTPAuthorizationCredentials | None, Depends(bearer)]) -> User:
    """Resolves the signed-in user from `Authorization: Bearer <JWT access token>`; 401 otherwise."""
    return await auth.current_user(creds.credentials if creds else None)


def get_goal_service(db: DbSession) -> GoalService:
    return GoalService(db)


CurrentUser = Annotated[User, Depends(get_current_user)]
Goals = Annotated[GoalService, Depends(get_goal_service)]
