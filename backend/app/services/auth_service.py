"""Registration, login, token refresh/rotation, logout and the demo account.

Access tokens: short-lived JWTs (stateless). Refresh tokens: opaque, stored hashed, rotated on every
use; presenting an already-rotated token revokes all of that user's sessions (token theft signal)."""
import uuid
from dataclasses import dataclass
from datetime import UTC, date, datetime, timedelta
from decimal import Decimal

from sqlalchemy.ext.asyncio import AsyncSession

from app.core.config import get_settings
from app.core.errors import ConflictError, InvalidCredentials, UnauthorizedError
from app.core.security import create_access_token, decode_access_token, hash_password, hash_token, new_refresh_token, verify_password
from app.models.goal import GoalStatus, SavingsGoal
from app.models.user import RefreshToken, User
from app.repositories.goal_repository import GoalRepository
from app.repositories.user_repository import RefreshTokenRepository, UserRepository
from app.schemas.auth import LoginRequest, RegisterRequest


@dataclass
class Session:
    user: User
    access_token: str
    expires_in: int
    refresh_token: str
    persistent: bool


class AuthService:
    def __init__(self, db: AsyncSession):
        self.db = db
        self.users = UserRepository(db)
        self.tokens = RefreshTokenRepository(db)

    async def register(self, data: RegisterRequest) -> Session:
        if await self.users.get_by_email(data.email):
            raise ConflictError("An account with this email already exists", [{"field": "email", "message": "already registered"}])
        user = await self.users.add(User(
            full_name=data.full_name, email=data.email, hashed_password=hash_password(data.password),
            currency=data.currency or get_settings().default_currency,
        ))
        session = await self._issue(user, persistent=True)
        await self.db.commit()
        return session

    async def login(self, data: LoginRequest) -> Session:
        user = await self.users.get_by_email(data.email)
        # verify_password always runs bcrypt (against a dummy hash for unknown emails) to keep timing uniform
        if not verify_password(data.password, user.hashed_password if user else None) or user is None or not user.is_active:
            raise InvalidCredentials("Invalid email or password")
        session = await self._issue(user, persistent=data.remember_me)
        await self.db.commit()
        return session

    async def refresh(self, raw: str | None) -> Session:
        if not raw:
            raise UnauthorizedError("Missing refresh token")
        now = datetime.now(UTC)
        row = await self.tokens.get_by_hash_for_update(hash_token(raw))
        if row is None:
            raise UnauthorizedError("Invalid refresh token")
        if row.revoked_at is not None:
            # A rotated token was replayed: assume it was stolen and end every session of this user.
            await self.tokens.revoke_all_for_user(row.user_id, now)
            await self.db.commit()
            raise UnauthorizedError("Refresh token was already used — please sign in again")
        if row.expires_at <= now:
            raise UnauthorizedError("Session expired — please sign in again")
        user = await self.users.get(row.user_id)
        if user is None or not user.is_active:
            raise UnauthorizedError("Account is disabled")
        row.revoked_at = now
        session = await self._issue(user, persistent=row.persistent)
        await self.db.commit()
        return session

    async def logout(self, raw: str | None) -> None:
        if not raw:
            return
        row = await self.tokens.get_by_hash_for_update(hash_token(raw))
        if row is not None and row.revoked_at is None:
            row.revoked_at = datetime.now(UTC)
            await self.db.commit()

    async def current_user(self, access_token: str | None) -> User:
        if not access_token:
            raise UnauthorizedError("Missing bearer token")
        user_id = decode_access_token(access_token)
        user = await self.users.get(user_id) if user_id else None
        if user is None or not user.is_active:
            raise UnauthorizedError("Invalid or expired token")
        return user

    async def demo(self) -> Session:
        """Sign into the shared demo account, creating and seeding it on first use (no password: demo only)."""
        s = get_settings()
        user = await self.users.get_by_email(s.demo_email)
        if user is None:
            user = await self.users.add(User(full_name="Demo User", email=s.demo_email, currency="INR"))
        goals = GoalRepository(self.db)
        if not await goals.list_for_user(user.id):
            for g in _demo_goals(user.id):
                await goals.add(g)
        session = await self._issue(user, persistent=False)
        await self.db.commit()
        return session

    async def _issue(self, user: User, persistent: bool) -> Session:
        s = get_settings()
        now = datetime.now(UTC)
        raw = new_refresh_token()
        ttl = timedelta(days=s.refresh_token_expire_days) if persistent else timedelta(hours=s.refresh_token_short_hours)
        await self.tokens.add(RefreshToken(user_id=user.id, token_hash=hash_token(raw), persistent=persistent, expires_at=now + ttl, created_at=now))
        access, expires_in = create_access_token(user.id)
        return Session(user=user, access_token=access, expires_in=expires_in, refresh_token=raw, persistent=persistent)


def _demo_goals(user_id: uuid.UUID) -> list[SavingsGoal]:
    today = date.today()
    in_months = lambda m: date(today.year + (today.month - 1 + m) // 12, (today.month - 1 + m) % 12 + 1, 1)  # noqa: E731
    rows = [
        ("Goa Holiday", "60000", "18000", 5, "#f97316", "palmtree", GoalStatus.ACTIVE),
        ("Emergency Fund", "150000", "90000", 10, "#ef4444", "shield", GoalStatus.ACTIVE),
        ("New Laptop", "80000", "80000", 2, "#6366f1", "laptop", GoalStatus.REACHED),
    ]
    return [
        SavingsGoal(user_id=user_id, name=n, target_amount=Decimal(t), saved_amount=Decimal(sv), currency="INR",
                    target_date=in_months(m), color=c, icon=i, status=st, note=None)
        for n, t, sv, m, c, i, st in rows
    ]
