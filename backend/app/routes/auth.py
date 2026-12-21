"""/api/v1/auth — register, login, refresh, logout, me, demo, forgot-password.

The refresh token travels in an HTTP-only, SameSite=Lax cookie scoped to this router's path
(and is also returned in the body for non-browser clients). The access token is only ever
returned in the body and sent back as `Authorization: Bearer`."""
from typing import Annotated

from fastapi import APIRouter, Cookie, Response, status

from app.core.config import get_settings
from app.dependencies import Auth, CurrentUser
from app.schemas.auth import (
    AccessTokenResponse, AuthResponse, ForgotPasswordRequest, LoginRequest, MessageResponse, RefreshRequest, RegisterRequest, UserOut,
)
from app.services.auth_service import Session

router = APIRouter(prefix="/api/v1/auth", tags=["auth"])
COOKIE = "walletai_refresh"
COOKIE_PATH = "/api/v1/auth"
RefreshCookie = Annotated[str | None, Cookie(alias=COOKIE)]


def _set_cookie(response: Response, session: Session) -> None:
    s = get_settings()
    response.set_cookie(
        COOKIE, session.refresh_token, httponly=True, secure=s.cookie_secure, samesite="lax", path=COOKIE_PATH,
        # "Remember me" off → session cookie that disappears when the browser closes
        max_age=s.refresh_token_expire_days * 86400 if session.persistent else None,
    )


def _auth_response(response: Response, session: Session) -> AuthResponse:
    _set_cookie(response, session)
    return AuthResponse(user=UserOut.model_validate(session.user), access_token=session.access_token,
                        expires_in=session.expires_in, refresh_token=session.refresh_token)


@router.post("/register", response_model=AuthResponse, status_code=status.HTTP_201_CREATED)
async def register(body: RegisterRequest, response: Response, auth: Auth) -> AuthResponse:
    return _auth_response(response, await auth.register(body))


@router.post("/login", response_model=AuthResponse)
async def login(body: LoginRequest, response: Response, auth: Auth) -> AuthResponse:
    return _auth_response(response, await auth.login(body))


@router.post("/refresh", response_model=AccessTokenResponse)
async def refresh(response: Response, auth: Auth, cookie: RefreshCookie = None, body: RefreshRequest | None = None) -> AccessTokenResponse:
    try:
        session = await auth.refresh(cookie or (body.refresh_token if body else None))
    except Exception:
        response.delete_cookie(COOKIE, path=COOKIE_PATH)
        raise
    _set_cookie(response, session)
    return AccessTokenResponse(access_token=session.access_token, expires_in=session.expires_in,
                               refresh_token=session.refresh_token, user=UserOut.model_validate(session.user))


@router.post("/logout", status_code=status.HTTP_204_NO_CONTENT)
async def logout(auth: Auth, cookie: RefreshCookie = None, body: RefreshRequest | None = None) -> Response:
    await auth.logout(cookie or (body.refresh_token if body else None))
    response = Response(status_code=status.HTTP_204_NO_CONTENT)
    response.delete_cookie(COOKIE, path=COOKIE_PATH)
    return response


@router.get("/me", response_model=UserOut)
async def me(user: CurrentUser) -> UserOut:
    return UserOut.model_validate(user)


@router.post("/demo", response_model=AuthResponse)
async def demo(response: Response, auth: Auth) -> AuthResponse:
    return _auth_response(response, await auth.demo())


@router.post("/forgot-password", response_model=MessageResponse, status_code=status.HTTP_202_ACCEPTED)
async def forgot_password(body: ForgotPasswordRequest) -> MessageResponse:
    """Same answer whether or not the email exists. Sending the email needs a mail provider (not configured)."""
    return MessageResponse(message="If an account exists for that email, we've sent password reset instructions.")
