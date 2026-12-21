"""Domain errors and the single, consistent error response shape:

    {"error": {"code": "GOAL_NOT_FOUND", "message": "...", "details": [...]}}
"""
from typing import Any

from fastapi import FastAPI, Request, status
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse


class AppError(Exception):
    status_code = status.HTTP_400_BAD_REQUEST
    code = "BAD_REQUEST"

    def __init__(self, message: str, details: list[dict[str, Any]] | None = None):
        super().__init__(message)
        self.message = message
        self.details = details or []


class NotFoundError(AppError):
    status_code, code = status.HTTP_404_NOT_FOUND, "NOT_FOUND"


class UnauthorizedError(AppError):
    status_code, code = status.HTTP_401_UNAUTHORIZED, "UNAUTHORIZED"


class InvalidCredentials(AppError):
    """Login failure — deliberately does not say whether the email or the password was wrong."""
    status_code, code = status.HTTP_401_UNAUTHORIZED, "INVALID_CREDENTIALS"


class ValidationFailed(AppError):
    status_code, code = 422, "VALIDATION_ERROR"


class ConflictError(AppError):
    status_code, code = status.HTTP_409_CONFLICT, "CONFLICT"


def _body(code: str, message: str, details: list[dict[str, Any]] | None = None) -> dict[str, Any]:
    return {"error": {"code": code, "message": message, "details": details or []}}


def register_error_handlers(app: FastAPI) -> None:
    @app.exception_handler(AppError)
    async def _app_error(_: Request, exc: AppError) -> JSONResponse:
        headers = {"WWW-Authenticate": "Bearer"} if isinstance(exc, UnauthorizedError) else None
        return JSONResponse(_body(exc.code, exc.message, exc.details), status_code=exc.status_code, headers=headers)

    @app.exception_handler(RequestValidationError)
    async def _validation(_: Request, exc: RequestValidationError) -> JSONResponse:
        details = [
            {"field": ".".join(str(p) for p in e["loc"] if p != "body"), "message": e["msg"].removeprefix("Value error, ")}
            for e in exc.errors()
        ]
        message = details[0]["message"] if details else "Invalid request"
        return JSONResponse(_body("VALIDATION_ERROR", message, details), status_code=422)
