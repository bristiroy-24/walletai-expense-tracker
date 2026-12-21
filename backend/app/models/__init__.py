"""Import every model here so Alembic autogenerate and Base.metadata see them."""
from app.models.base import Base
from app.models.goal import GoalStatus, SavingsGoal
from app.models.user import RefreshToken, User

__all__ = ["Base", "GoalStatus", "RefreshToken", "SavingsGoal", "User"]
