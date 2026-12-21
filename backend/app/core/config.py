"""Application settings, read from environment variables / backend/.env."""
from functools import lru_cache

from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", extra="ignore")

    database_url: str = "postgresql+psycopg://walletai:CHANGE_ME@localhost:5432/walletai"
    test_database_url: str = "postgresql+psycopg://walletai:CHANGE_ME@localhost:5432/walletai_test"
    cors_origins: str = "http://localhost:5173,http://127.0.0.1:5173"
    default_currency: str = "INR"
    supported_currencies: tuple[str, ...] = ("INR", "USD", "EUR", "GBP", "AED", "SGD")

    # Auth — override JWT_SECRET_KEY in every real environment
    jwt_secret_key: str = "dev-only-change-me-0123456789abcdef0123456789abcdef"
    jwt_algorithm: str = "HS256"
    access_token_expire_minutes: int = 15
    refresh_token_expire_days: int = 30
    #: refresh lifetime when "Remember me" is off (cookie is also session-only)
    refresh_token_short_hours: int = 24
    #: Secure flag on the refresh cookie — must be true behind HTTPS
    cookie_secure: bool = False
    demo_email: str = "demo@walletai.app"

    @property
    def cors_origin_list(self) -> list[str]:
        return [o.strip() for o in self.cors_origins.split(",") if o.strip()]


@lru_cache
def get_settings() -> Settings:
    return Settings()
