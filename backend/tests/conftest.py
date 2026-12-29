"""
Shared fixtures. Tests run against an in-memory SQLite database, so neither
Postgres nor a running server is needed.
"""

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

from backend.api import api
from backend.cache.cache_manager import init_cache_manager
from backend.database.tables import Base, User
from backend.rate_limiter import FastAPILimiter

PASSWORD = "Passw0rdXyz"

# bcrypt at production cost makes every register/login take ~0.3s; use the minimum for tests.
from backend.auth.auth import pwd_context  # noqa: E402

pwd_context.update(bcrypt__rounds=4)


@pytest.fixture()
def session_factory():
    engine = create_engine(
        "sqlite://",
        connect_args={"check_same_thread": False},
        poolclass=StaticPool,
    )
    Base.metadata.create_all(engine)
    yield sessionmaker(bind=engine, expire_on_commit=False)
    engine.dispose()


@pytest.fixture()
def db(session_factory):
    session = session_factory()
    yield session
    session.close()


@pytest.fixture()
def client(session_factory):
    # A fresh cache per test keeps rate-limit counters from leaking between tests.
    init_cache_manager(max_size=100, ttl=3600)
    api.state.db_sessionmaker = session_factory
    # No `with` block: skip the lifespan, which would connect to Postgres.
    import asyncio

    asyncio.run(FastAPILimiter.init())
    return TestClient(api)


@pytest.fixture()
def make_user(client):
    """Register a user through the API and return (email, response json)."""

    def _make(email="user@example.com", password=PASSWORD):
        res = client.post("/api/v1/auth/register", json={"email": email, "password": password})
        assert res.status_code == 201, res.text
        return email, res.json()

    return _make


@pytest.fixture()
def login(client):
    def _login(email="user@example.com", password=PASSWORD):
        return client.post("/api/v1/auth/login", json={"email": email, "password": password})

    return _login


@pytest.fixture()
def auth_headers(make_user, login):
    make_user()
    token = login().json()["access_token"]
    return {"Authorization": f"Bearer {token}"}


@pytest.fixture()
def make_admin(client, db, make_user, login):
    """Register a user, promote it to admin in the DB, and return its auth headers."""

    def _make(email="admin@example.com"):
        make_user(email)
        db.query(User).filter(User.email == email).update({"scopes": "admin"})
        db.commit()
        token = login(email).json()["access_token"]
        return {"Authorization": f"Bearer {token}"}

    return _make
