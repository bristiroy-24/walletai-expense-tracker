"""Tests run against a real PostgreSQL database (TEST_DATABASE_URL), migrated with Alembic,
so constraints, enums, Numeric precision and the async driver behave exactly as in production."""
import asyncio
import sys
import uuid
from collections.abc import AsyncIterator, Iterator

# psycopg async requires SelectorEventLoop on Windows (ProactorEventLoop is not supported)
if sys.platform == "win32":
    asyncio.set_event_loop_policy(asyncio.WindowsSelectorEventLoopPolicy())

import pytest
from alembic import command
from alembic.config import Config
from fastapi.testclient import TestClient
from sqlalchemy import create_engine, pool, text
from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker, create_async_engine

from app.core.config import get_settings
from app.core.database import get_db
from app.main import create_app

TEST_URL = get_settings().test_database_url


@pytest.fixture(scope="session")
def migrated() -> str:
    cfg = Config("alembic.ini")
    cfg.cmd_opts = type("o", (), {"x": [f"db_url={TEST_URL}"]})()  # pass -x db_url to env.py
    command.downgrade(cfg, "base")
    command.upgrade(cfg, "head")
    return TEST_URL


def make_sessionmaker() -> async_sessionmaker[AsyncSession]:
    # NullPool: TestClient runs the app on its own event loop; pooled connections must not cross loops.
    return async_sessionmaker(create_async_engine(TEST_URL, poolclass=pool.NullPool), expire_on_commit=False, autoflush=False)


@pytest.fixture()
def client(migrated) -> Iterator[TestClient]:
    sync = create_engine(TEST_URL)
    with sync.begin() as c:
        c.execute(text("TRUNCATE refresh_tokens, savings_goals, users CASCADE"))
    sync.dispose()
    Session = make_sessionmaker()

    async def _db() -> AsyncIterator[AsyncSession]:
        async with Session() as db:
            yield db

    app = create_app()
    app.dependency_overrides[get_db] = _db
    with TestClient(app) as c:
        yield c


def register(client: TestClient, email: str | None = None, password: str = "s3cret-pass", **extra) -> dict:
    r = client.post("/api/v1/auth/register", json={"full_name": "Test User", "email": email or f"u{uuid.uuid4().hex[:8]}@example.com",
                                                   "password": password, **extra})
    assert r.status_code == 201, r.text
    return r.json()


def new_user(client: TestClient) -> dict[str, str]:
    return {"Authorization": f"Bearer {register(client)['access_token']}"}


@pytest.fixture()
def auth(client) -> dict[str, str]:
    return new_user(client)
