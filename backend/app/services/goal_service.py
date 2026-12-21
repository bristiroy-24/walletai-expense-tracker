"""Business rules for savings goals.

Status rules
- New goal: ACTIVE, or REACHED straight away if saved >= target.
- Saving changes: an ACTIVE goal becomes REACHED when saved reaches target; a REACHED goal
  goes back to ACTIVE if the target is raised above what is saved. PAUSED goals keep their
  status (resuming re-evaluates it).
- Manual status change: PAUSED only from ACTIVE; ACTIVE (resume / re-open) only while
  saved < target; REACHED (mark complete) from ACTIVE or PAUSED.
All maths uses Decimal; progress is capped at 100%.
"""
import uuid
from decimal import ROUND_HALF_UP, Decimal

from sqlalchemy.ext.asyncio import AsyncSession

from app.core.errors import ConflictError, NotFoundError, ValidationFailed
from app.models.goal import GoalStatus, SavingsGoal
from app.repositories.goal_repository import GoalRepository
from app.schemas.goal import GoalCreate, GoalListResponse, GoalResponse, GoalUpdate

HUNDRED = Decimal("100")
TWO_DP = Decimal("0.01")


def progress_percent(saved: Decimal, target: Decimal) -> Decimal:
    if target <= 0:
        return Decimal("0.00")
    return min(HUNDRED, (saved / target * HUNDRED)).quantize(TWO_DP, rounding=ROUND_HALF_UP)


def remaining_amount(saved: Decimal, target: Decimal) -> Decimal:
    return max(Decimal("0"), target - saved).quantize(TWO_DP)


def to_response(goal: SavingsGoal) -> GoalResponse:
    return GoalResponse.model_validate(
        {
            **{c: getattr(goal, c) for c in (
                "id", "name", "target_amount", "saved_amount", "currency", "target_date",
                "color", "icon", "note", "status", "created_at", "updated_at")},
            "remaining_amount": remaining_amount(goal.saved_amount, goal.target_amount),
            "progress_percent": progress_percent(goal.saved_amount, goal.target_amount),
        }
    )


def _auto_status(goal: SavingsGoal) -> None:
    reached = goal.saved_amount >= goal.target_amount
    if goal.status == GoalStatus.ACTIVE and reached:
        goal.status = GoalStatus.REACHED
    elif goal.status == GoalStatus.REACHED and not reached:
        goal.status = GoalStatus.ACTIVE


class GoalService:
    def __init__(self, db: AsyncSession):
        self.db = db
        self.repo = GoalRepository(db)

    async def list(self, user_id: uuid.UUID, status: GoalStatus | None = None) -> GoalListResponse:
        return GoalListResponse(
            items=[to_response(g) for g in await self.repo.list_for_user(user_id, status)],
            counts=await self.repo.count_by_status(user_id),
        )

    async def get(self, user_id: uuid.UUID, goal_id: uuid.UUID) -> GoalResponse:
        return to_response(await self._owned(user_id, goal_id))

    async def create(self, user_id: uuid.UUID, data: GoalCreate) -> GoalResponse:
        goal = SavingsGoal(user_id=user_id, status=GoalStatus.ACTIVE, **data.model_dump())
        _auto_status(goal)
        goal = await self.repo.add(goal)
        await self.db.commit()
        return to_response(goal)

    async def update(self, user_id: uuid.UUID, goal_id: uuid.UUID, data: GoalUpdate) -> GoalResponse:
        goal = await self._owned(user_id, goal_id)
        changes = data.model_dump(exclude_unset=True)
        for field in ("name", "target_amount", "saved_amount", "currency", "target_date", "color", "icon"):
            if field in changes and changes[field] is None:
                raise ValidationFailed(f"{field.replace('_', ' ').capitalize()} cannot be empty", [{"field": field, "message": "cannot be null"}])
        for field, value in changes.items():
            setattr(goal, field, value)
        if goal.saved_amount > goal.target_amount:
            await self.db.rollback()
            raise ValidationFailed("Saved amount cannot exceed the target amount", [{"field": "saved_amount", "message": "exceeds target"}])
        _auto_status(goal)
        goal = await self.repo.save(goal)
        await self.db.commit()
        return to_response(goal)

    async def change_status(self, user_id: uuid.UUID, goal_id: uuid.UUID, status: GoalStatus) -> GoalResponse:
        goal = await self._owned(user_id, goal_id)
        if status == goal.status:
            return to_response(goal)
        if status == GoalStatus.PAUSED and goal.status != GoalStatus.ACTIVE:
            raise ConflictError("Only active goals can be paused")
        if status == GoalStatus.ACTIVE and goal.saved_amount >= goal.target_amount:
            raise ConflictError("This goal has already reached its target — raise the target to keep saving")
        goal.status = status
        goal = await self.repo.save(goal)
        await self.db.commit()
        return to_response(goal)

    async def contribute(self, user_id: uuid.UUID, goal_id: uuid.UUID, amount: Decimal) -> GoalResponse:
        """Atomically add money to an ACTIVE goal: row lock -> check -> increment -> auto-status -> commit."""
        goal = await self.repo.lock_for_user(user_id, goal_id)
        if goal is None:
            await self.db.rollback()
            raise NotFoundError("Goal not found")
        if goal.status != GoalStatus.ACTIVE:
            await self.db.rollback()
            raise ConflictError("Only active goals can receive contributions")
        remaining = remaining_amount(goal.saved_amount, goal.target_amount)
        if amount > remaining:
            await self.db.rollback()
            raise ValidationFailed(
                f"Contribution exceeds the remaining amount ({remaining})",
                [{"field": "amount", "message": f"at most {remaining}"}],
            )
        goal.saved_amount = goal.saved_amount + amount
        _auto_status(goal)
        goal = await self.repo.save(goal)
        await self.db.commit()
        return to_response(goal)

    async def delete(self, user_id: uuid.UUID, goal_id: uuid.UUID) -> None:
        await self.repo.delete(await self._owned(user_id, goal_id))
        await self.db.commit()

    async def _owned(self, user_id: uuid.UUID, goal_id: uuid.UUID) -> SavingsGoal:
        goal = await self.repo.get_for_user(user_id, goal_id)
        if goal is None:
            raise NotFoundError("Goal not found")
        return goal
