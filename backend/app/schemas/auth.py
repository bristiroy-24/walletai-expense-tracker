"""Auth request/response models (Pydantic v2). Emails are trimmed and lower-cased on the way in."""
import re
import uuid
from typing import Annotated

from pydantic import AfterValidator, BaseModel, ConfigDict, EmailStr, Field, field_validator

from app.core.config import get_settings

MIN_PASSWORD = 8
MAX_PASSWORD_BYTES = 72  # bcrypt only uses the first 72 bytes; refuse longer instead of silently truncating

Email = Annotated[EmailStr, AfterValidator(lambda v: v.strip().lower())]


class RegisterRequest(BaseModel):
    full_name: str = Field(min_length=1, max_length=120)
    email: Email
    password: str
    currency: str | None = None

    @field_validator("full_name")
    @classmethod
    def _name(cls, v: str) -> str:
        v = re.sub(r"\s+", " ", v).strip()
        if not v:
            raise ValueError("Full name is required")
        return v

    @field_validator("password")
    @classmethod
    def _password(cls, v: str) -> str:
        if len(v) < MIN_PASSWORD:
            raise ValueError(f"Password must be at least {MIN_PASSWORD} characters")
        if len(v.encode()) > MAX_PASSWORD_BYTES:
            raise ValueError(f"Password must be at most {MAX_PASSWORD_BYTES} bytes")
        return v

    @field_validator("currency")
    @classmethod
    def _currency(cls, v: str | None) -> str | None:
        if v is None:
            return v
        v = v.upper()
        if v not in get_settings().supported_currencies:
            raise ValueError("Unsupported currency")
        return v


class LoginRequest(BaseModel):
    email: Email
    password: str = Field(min_length=1, max_length=256)
    remember_me: bool = False


class RefreshRequest(BaseModel):
    """Non-browser clients send the refresh token in the body; browsers use the HTTP-only cookie."""
    refresh_token: str | None = None


class ForgotPasswordRequest(BaseModel):
    email: Email


class UserOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: uuid.UUID
    full_name: str
    email: str | None
    currency: str


class AuthResponse(BaseModel):
    user: UserOut
    access_token: str
    token_type: str = "bearer"
    expires_in: int
    #: also set as an HTTP-only cookie; returned for mobile/CLI clients
    refresh_token: str


class AccessTokenResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    expires_in: int
    refresh_token: str
    user: UserOut


class MessageResponse(BaseModel):
    message: str
