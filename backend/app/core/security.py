"""Password hashing (bcrypt) and token helpers (JWT access tokens, opaque refresh tokens)."""
import hashlib
import secrets
import uuid
from datetime import UTC, datetime, timedelta

import bcrypt
import jwt

from app.core.config import get_settings

BCRYPT_ROUNDS = 12
# Used when the email is unknown so a failed login takes as long as a wrong password (no user enumeration by timing).
_DUMMY_HASH = bcrypt.hashpw(b"not-a-real-password", bcrypt.gensalt(BCRYPT_ROUNDS)).decode()


def hash_password(password: str) -> str:
    return bcrypt.hashpw(password.encode(), bcrypt.gensalt(BCRYPT_ROUNDS)).decode()


def verify_password(password: str, hashed: str | None) -> bool:
    ok = bcrypt.checkpw(password.encode(), (hashed or _DUMMY_HASH).encode())
    return ok and hashed is not None


def create_access_token(user_id: uuid.UUID) -> tuple[str, int]:
    """Short-lived signed JWT. Returns (token, lifetime in seconds)."""
    s = get_settings()
    now = datetime.now(UTC)
    ttl = timedelta(minutes=s.access_token_expire_minutes)
    payload = {"sub": str(user_id), "type": "access", "iat": now, "exp": now + ttl, "jti": secrets.token_hex(8)}
    return jwt.encode(payload, s.jwt_secret_key, algorithm=s.jwt_algorithm), int(ttl.total_seconds())


def decode_access_token(token: str) -> uuid.UUID | None:
    """User id from a valid, unexpired access token; None for anything else."""
    s = get_settings()
    try:
        payload = jwt.decode(token, s.jwt_secret_key, algorithms=[s.jwt_algorithm], options={"require": ["exp", "sub"]})
        if payload.get("type") != "access":
            return None
        return uuid.UUID(payload["sub"])
    except (jwt.PyJWTError, ValueError):
        return None


def new_refresh_token() -> str:
    """Opaque random refresh token; only its SHA-256 hash is stored."""
    return secrets.token_urlsafe(48)


def hash_token(token: str) -> str:
    return hashlib.sha256(token.encode()).hexdigest()
