"""Data access for savings goals. Every query is scoped to an owner (user_id) —
a goal that belongs to someone else is simply "not found"."""
import uuid

from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.goal import GoalStatus, SavingsGoal


class GoalRepository:
    def __init__(self, db: AsyncSession):
        self.db = db

    async def list_for_user(self, user_id: uuid.UUID, status: GoalStatus | None = None) -> list[SavingsGoal]:
        stmt = select(SavingsGoal).where(SavingsGoal.user_id == user_id)
        if status is not None:
            stmt = stmt.where(SavingsGoal.status == status)
        stmt = stmt.order_by(SavingsGoal.target_date.asc(), SavingsGoal.created_at.desc())
        return list(await self.db.scalars(stmt))

    async def count_by_status(self, user_id: uuid.UUID) -> dict[GoalStatus, int]:
        rows = await self.db.execute(
            select(SavingsGoal.status, func.count()).where(SavingsGoal.user_id == user_id).group_by(SavingsGoal.status)
        )
        counts = {s: 0 for s in GoalStatus}
        counts.update({status: n for status, n in rows})
        return counts

    async def get_for_user(self, user_id: uuid.UUID, goal_id: uuid.UUID) -> SavingsGoal | None:
        return await self.db.scalar(select(SavingsGoal).where(SavingsGoal.id == goal_id, SavingsGoal.user_id == user_id))

    async def lock_for_user(self, user_id: uuid.UUID, goal_id: uuid.UUID) -> SavingsGoal | None:
        """Row-locks the goal (SELECT ... FOR UPDATE) so concurrent contributions are applied one at a time."""
        stmt = select(SavingsGoal).where(SavingsGoal.id == goal_id, SavingsGoal.user_id == user_id).with_for_update()
        return await self.db.scalar(stmt.execution_options(populate_existing=True))

    async def add(self, goal: SavingsGoal) -> SavingsGoal:
        self.db.add(goal)
        await self.db.flush()
        await self.db.refresh(goal)
        return goal

    async def save(self, goal: SavingsGoal) -> SavingsGoal:
        await self.db.flush()
        await self.db.refresh(goal)
        return goal

    async def delete(self, goal: SavingsGoal) -> None:
        await self.db.delete(goal)
        await self.db.flush()
