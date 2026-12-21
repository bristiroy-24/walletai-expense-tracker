import uuid

from fastapi import APIRouter, Response, status

from app.dependencies import CurrentUser, Goals
from app.models.goal import GoalStatus
from app.schemas.goal import ContributionCreate, GoalCreate, GoalListResponse, GoalResponse, GoalStatusUpdate, GoalUpdate

router = APIRouter(prefix="/api/goals", tags=["goals"])


@router.get("", response_model=GoalListResponse)
async def list_goals(user: CurrentUser, goals: Goals, status: GoalStatus | None = None) -> GoalListResponse:
    return await goals.list(user.id, status)


@router.post("", response_model=GoalResponse, status_code=status.HTTP_201_CREATED)
async def create_goal(body: GoalCreate, user: CurrentUser, goals: Goals) -> GoalResponse:
    return await goals.create(user.id, body)


@router.get("/{goal_id}", response_model=GoalResponse)
async def get_goal(goal_id: uuid.UUID, user: CurrentUser, goals: Goals) -> GoalResponse:
    return await goals.get(user.id, goal_id)


@router.put("/{goal_id}", response_model=GoalResponse)
async def update_goal(goal_id: uuid.UUID, body: GoalUpdate, user: CurrentUser, goals: Goals) -> GoalResponse:
    return await goals.update(user.id, goal_id, body)


@router.patch("/{goal_id}/status", response_model=GoalResponse)
async def change_status(goal_id: uuid.UUID, body: GoalStatusUpdate, user: CurrentUser, goals: Goals) -> GoalResponse:
    return await goals.change_status(user.id, goal_id, body.status)


@router.post("/{goal_id}/contributions", response_model=GoalResponse)
async def add_contribution(goal_id: uuid.UUID, body: ContributionCreate, user: CurrentUser, goals: Goals) -> GoalResponse:
    return await goals.contribute(user.id, goal_id, body.amount)


@router.delete("/{goal_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_goal(goal_id: uuid.UUID, user: CurrentUser, goals: Goals) -> Response:
    await goals.delete(user.id, goal_id)
    return Response(status_code=status.HTTP_204_NO_CONTENT)
