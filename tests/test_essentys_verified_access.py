from datetime import UTC, datetime, timedelta
from types import SimpleNamespace

import pytest
from fastapi import HTTPException

from src.pharmaviyum.modules.auth import deps


class FakeRedis:
    def __init__(self, revoked: bool = False) -> None:
        self.revoked = revoked

    async def get(self, key: str) -> str | None:
        return "1" if self.revoked else None


@pytest.mark.asyncio
async def test_essentys_verified_user_dependency_rejects_unverified_user():
    user = SimpleNamespace(email_verified_at=None)

    with pytest.raises(HTTPException) as exc_info:
        await deps.get_current_verified_user(user, "access-token")

    assert exc_info.value.status_code == 403


@pytest.mark.asyncio
async def test_essentys_verified_user_dependency_accepts_verified_user(monkeypatch):
    user = SimpleNamespace(email_verified_at=datetime.now(UTC))
    monkeypatch.setattr(
        deps,
        "decode_access_token",
        lambda token: {"exp": int((datetime.now(UTC) + timedelta(minutes=5)).timestamp())},
    )
    monkeypatch.setattr(deps, "get_redis", lambda: _fake_redis())

    result = await deps.get_current_verified_user(user, "access-token")

    assert result is user


@pytest.mark.asyncio
async def test_essentys_verified_user_dependency_rejects_revoked_session(monkeypatch):
    user = SimpleNamespace(email_verified_at=datetime.now(UTC))
    monkeypatch.setattr(
        deps,
        "decode_access_token",
        lambda token: {"exp": int((datetime.now(UTC) + timedelta(minutes=5)).timestamp())},
    )
    monkeypatch.setattr(deps, "get_redis", lambda: _fake_redis(revoked=True))

    with pytest.raises(HTTPException) as exc_info:
        await deps.get_current_verified_user(user, "access-token")

    assert exc_info.value.status_code == 401


async def _fake_redis(revoked: bool = False) -> FakeRedis:
    return FakeRedis(revoked=revoked)
