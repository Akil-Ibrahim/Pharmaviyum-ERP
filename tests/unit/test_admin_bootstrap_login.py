"""Regression tests for the configured administrator bootstrap login."""

from types import SimpleNamespace
from unittest.mock import AsyncMock, MagicMock

import pytest

from src.pharmaviyum.api.v1 import auth


@pytest.mark.asyncio
async def test_existing_bootstrap_admin_login_does_not_rehash_or_write(monkeypatch):
    """A healthy admin account should authenticate without bcrypt or DB writes."""
    admin = SimpleNamespace(
        id=7,
        username="admin",
        hashed_password="existing-hash",
        is_active=True,
        is_superuser=True,
    )
    result = MagicMock()
    result.scalar_one_or_none.return_value = admin
    db = MagicMock()
    db.execute = AsyncMock(return_value=result)
    db.commit = AsyncMock()
    db.refresh = AsyncMock()

    monkeypatch.setattr(auth.settings, "ADMIN_USER", "admin")
    monkeypatch.setattr(auth.settings, "ADMIN_PASSWORD", "a-secure-bootstrap-password")
    monkeypatch.setattr(auth, "_verify_password", lambda plain, hashed: True)
    monkeypatch.setattr(
        auth,
        "create_access_token",
        lambda subject: f"token-for-{subject}",
    )

    response = await auth.token(
        SimpleNamespace(
            username="admin",
            password="a-secure-bootstrap-password",
        ),
        db,
    )

    assert response == {
        "access_token": "token-for-7",
        "token_type": "bearer",
    }
    db.commit.assert_not_awaited()
    db.refresh.assert_not_awaited()


@pytest.mark.asyncio
async def test_existing_bootstrap_admin_is_reconciled_when_hash_is_stale(monkeypatch):
    """A changed configured password is re-hashed and persisted exactly once."""
    admin = SimpleNamespace(
        id=7,
        username="admin",
        hashed_password="stale-hash",
        is_active=True,
        is_superuser=True,
    )
    result = MagicMock()
    result.scalar_one_or_none.return_value = admin
    db = MagicMock()
    db.execute = AsyncMock(return_value=result)
    db.commit = AsyncMock()
    db.refresh = AsyncMock()

    monkeypatch.setattr(auth.settings, "ADMIN_USER", "admin")
    monkeypatch.setattr(auth.settings, "ADMIN_PASSWORD", "a-secure-bootstrap-password")
    monkeypatch.setattr(auth, "_verify_password", lambda plain, hashed: False)
    monkeypatch.setattr(auth.pwd_context, "hash", lambda password: "fresh-hash")
    monkeypatch.setattr(
        auth, "create_access_token", lambda subject: f"token-for-{subject}"
    )

    response = await auth.token(
        SimpleNamespace(
            username="admin",
            password="a-secure-bootstrap-password",
        ),
        db,
    )

    assert response["access_token"] == "token-for-7"
    assert admin.hashed_password == "fresh-hash"
    db.commit.assert_awaited_once()
    db.refresh.assert_awaited_once_with(admin)


@pytest.mark.asyncio
async def test_inactive_user_cannot_obtain_access_token(monkeypatch):
    """A valid password must not produce a token for an inactive account."""
    user = SimpleNamespace(
        id=42,
        username="suspended-user",
        hashed_password="existing-hash",
        is_active=False,
        is_superuser=False,
    )
    monkeypatch.setattr(auth.settings, "ADMIN_PASSWORD", None)
    monkeypatch.setattr(
        auth,
        "_get_user_by_username_or_email",
        AsyncMock(return_value=user),
    )
    monkeypatch.setattr(auth, "_verify_password", lambda plain, hashed: True)
    create_access_token = MagicMock()
    monkeypatch.setattr(auth, "create_access_token", create_access_token)

    with pytest.raises(auth.HTTPException) as exc_info:
        await auth.token(
            SimpleNamespace(username="suspended-user", password="correct-password"),
            AsyncMock(),
        )

    assert exc_info.value.status_code == 403
    assert exc_info.value.detail == "Inactive user"
    create_access_token.assert_not_called()


@pytest.mark.asyncio
async def test_active_user_token_and_me_payload_contract(monkeypatch):
    """The frontend's token-then-me contract works for a regular active user."""
    user = SimpleNamespace(
        id=42,
        username="pharmacist",
        email="pharmacist@example.test",
        hashed_password="existing-hash",
        is_active=True,
        is_superuser=False,
        role="pharmacist",
    )
    monkeypatch.setattr(auth.settings, "ADMIN_PASSWORD", None)
    monkeypatch.setattr(
        auth,
        "_get_user_by_username_or_email",
        AsyncMock(return_value=user),
    )
    monkeypatch.setattr(auth, "_verify_password", lambda plain, hashed: True)
    monkeypatch.setattr(
        auth, "create_access_token", lambda subject: "test-access-token"
    )
    monkeypatch.setattr(
        auth,
        "decode_access_token",
        lambda token: (
            {"sub": "42", "exp": 1_900_000_000}
            if token == "test-access-token"
            else None
        ),
    )

    token_response = await auth.token(
        SimpleNamespace(username="pharmacist", password="correct-password"),
        AsyncMock(),
    )
    me_response = await auth.me(user, "test-access-token")

    assert token_response == {
        "access_token": "test-access-token",
        "token_type": "bearer",
    }
    assert me_response == {
        "accountNo": "pharmacist",
        "email": "pharmacist@example.test",
        "role": ["pharmacist"],
        "exp": 1_900_000_000_000,
    }


@pytest.mark.asyncio
async def test_invalid_password_is_rejected_without_issuing_token(monkeypatch):
    """Invalid credentials must remain a 401 and never mint an access token."""
    user = SimpleNamespace(
        id=42,
        username="pharmacist",
        hashed_password="existing-hash",
        is_active=True,
        is_superuser=False,
    )
    monkeypatch.setattr(auth.settings, "ADMIN_PASSWORD", None)
    monkeypatch.setattr(
        auth,
        "_get_user_by_username_or_email",
        AsyncMock(return_value=user),
    )
    monkeypatch.setattr(auth, "_verify_password", lambda plain, hashed: False)
    create_access_token = MagicMock()
    monkeypatch.setattr(auth, "create_access_token", create_access_token)

    with pytest.raises(auth.HTTPException) as exc_info:
        await auth.token(
            SimpleNamespace(username="pharmacist", password="wrong-password"),
            AsyncMock(),
        )

    assert exc_info.value.status_code == 401
    assert exc_info.value.detail == "Invalid credentials"
    create_access_token.assert_not_called()
