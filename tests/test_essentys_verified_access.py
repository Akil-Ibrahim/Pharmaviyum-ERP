from datetime import UTC, datetime
from types import SimpleNamespace

import pytest
from fastapi import HTTPException

from src.pharmaviyum.modules.auth.deps import get_current_verified_user


@pytest.mark.asyncio
async def test_essentys_verified_user_dependency_rejects_unverified_user():
    user = SimpleNamespace(email_verified_at=None)

    with pytest.raises(HTTPException) as exc_info:
        await get_current_verified_user(user)

    assert exc_info.value.status_code == 403


@pytest.mark.asyncio
async def test_essentys_verified_user_dependency_accepts_verified_user():
    user = SimpleNamespace(email_verified_at=datetime.now(UTC))

    result = await get_current_verified_user(user)

    assert result is user
