"""Request / response schemas for savings goals.

Money is accepted as number-or-string and always returned as a 2-dp string
(e.g. "5000.00") so clients never lose precision to binary floats.
"""
import re
import uuid
from datetime import date, datetime
from decimal import ROUND_HALF_UP, Decimal
from typing import Annotated

from pydantic import BaseModel, ConfigDict, Field, PlainSerializer, field_validator, model_validator

from app.core.config import get_settings
from app.models.goal import GoalStatus

TWO_DP = Decimal("0.01")
MAX_MONEY = Decimal("999999999999.99")  # fits Numeric(14, 2)
HEX_COLOR = re.compile(r"^#[0-9a-fA-F]{6}$")
ICON_KEY = re.compile(r"^[a-z0-9-]{1,32}$")

Money = Annotated[Decimal, PlainSerializer(lambda v: f"{v.quantize(TWO_DP)}", return_type=str)]


def _money(v: Decimal | None, field: str) -> Decimal | None:
    if v is None:
        return None
    if v.as_tuple().exponent < -2:  # type: ignore[operator]
        raise ValueError(f"{field} can have at most 2 decimal places")
    if v > MAX_MONEY:
        raise ValueError(f"{field} is too large")
    return v.quantize(TWO_DP, rounding=ROUND_HALF_UP)


class _GoalFields(BaseModel):
    @field_validator("name", check_fields=False)
    @classmethod
    def _name(cls, v: str | None) -> str | None:
        if v is None:
            return v
        v = " ".join(v.split())
        if not v:
            raise ValueError("Goal name is required")
        if len(v) > 80:
            raise ValueError("Goal name must be 80 characters or fewer")
        return v

    @field_validator("target_amount", check_fields=False)
    @classmethod
    def _target(cls, v: Decimal | None) -> Decimal | None:
        v = _money(v, "Target amount")
        if v is not None and v <= 0:
            raise ValueError("Target amount must be greater than zero")
        return v

    @field_validator("saved_amount", check_fields=False)
    @classmethod
    def _saved(cls, v: Decimal | None) -> Decimal | None:
        v = _money(v, "Saved amount")
        if v is not None and v < 0:
            raise ValueError("Saved amount cannot be negative")
        return v

    @field_validator("currency", check_fields=False)
    @classmethod
    def _currency(cls, v: str | None) -> str | None:
        if v is None:
            return v
        v = v.upper()
        if v not in get_settings().supported_currencies:
            raise ValueError(f"Currency must be one of {', '.join(get_settings().supported_currencies)}")
        return v

    @field_validator("color", check_fields=False)
    @classmethod
    def _color(cls, v: str | None) -> str | None:
        if v is not None and not HEX_COLOR.match(v):
            raise ValueError("Color must be a hex value like #22c55e")
        return v.lower() if v else v

    @field_validator("icon", check_fields=False)
    @classmethod
    def _icon(cls, v: str | None) -> str | None:
        if v is not None and not ICON_KEY.match(v):
            raise ValueError("Icon must be a short key such as 'plane'")
        return v

    @field_validator("note", check_fields=False)
    @classmethod
    def _note(cls, v: str | None) -> str | None:
        if v is None:
            return v
        v = v.strip()
        if len(v) > 1000:
            raise ValueError("Note must be 1000 characters or fewer")
        return v or None


class GoalCreate(_GoalFields):
    name: str
    target_amount: Decimal
    saved_amount: Decimal = Decimal("0")
    currency: str = Field(default_factory=lambda: get_settings().default_currency)
    target_date: date
    color: str = "#22c55e"
    icon: str = "target"
    note: str | None = None

    @model_validator(mode="after")
    def _saved_le_target(self) -> "GoalCreate":
        if self.saved_amount > self.target_amount:
            raise ValueError("Saved amount cannot exceed the target amount")
        return self


class GoalUpdate(_GoalFields):
    """Partial update — only the fields sent are changed. Cross-field rules are checked in the service."""

    name: str | None = None
    target_amount: Decimal | None = None
    saved_amount: Decimal | None = None
    currency: str | None = None
    target_date: date | None = None
    color: str | None = None
    icon: str | None = None
    note: str | None = None


class GoalStatusUpdate(BaseModel):
    status: GoalStatus


class GoalResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    name: str
    target_amount: Money
    saved_amount: Money
    remaining_amount: Money
    progress_percent: Money
    currency: str
    target_date: date
    color: str
    icon: str
    note: str | None
    status: GoalStatus
    created_at: datetime
    updated_at: datetime


class GoalListResponse(BaseModel):
    items: list[GoalResponse]
    counts: dict[GoalStatus, int]


class ContributionCreate(BaseModel):
    amount: Money

    @field_validator("amount")
    @classmethod
    def _positive(cls, v: Decimal) -> Decimal:
        if v <= 0:
            raise ValueError("Contribution must be greater than zero")
        if v.as_tuple().exponent < -2:
            raise ValueError("Contribution can have at most 2 decimal places")
        return v
