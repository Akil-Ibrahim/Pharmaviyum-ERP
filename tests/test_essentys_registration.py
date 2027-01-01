import pytest
from pydantic import ValidationError

from src.pharmaviyum.modules.auth.routes.essentys import (
    EssentysRegistrationRequest,
    _increment_registration_limit,
    _token_digest,
    _verification_email,
)


def test_essentys_registration_requires_all_profile_fields():
    payload = EssentysRegistrationRequest(
        first_name="Alex",
        last_name="Morgan",
        job_title="Infrastructure Administrator",
        email="alex@example.com",
        password="a-strong-password-2027",
        password_confirmation="a-strong-password-2027",
    )

    assert payload.first_name == "Alex"
    assert payload.last_name == "Morgan"
    assert payload.job_title == "Infrastructure Administrator"
    assert payload.email == "alex@example.com"


def test_essentys_registration_rejects_whitespace_only_profile_fields():
    with pytest.raises(ValidationError):
        EssentysRegistrationRequest(
            first_name="   ",
            last_name="Morgan",
            job_title="Administrator",
            email="alex@example.com",
            password="a-strong-password-2027",
            password_confirmation="a-strong-password-2027",
        )


def test_essentys_registration_rejects_mismatched_passwords():
    with pytest.raises(ValidationError):
        EssentysRegistrationRequest(
            first_name="Alex",
            last_name="Morgan",
            job_title="Administrator",
            email="alex@example.com",
            password="a-strong-password-2027",
            password_confirmation="a-different-password-2027",
        )


def test_essentys_registration_rejects_password_over_bcrypt_byte_limit():
    with pytest.raises(ValidationError):
        EssentysRegistrationRequest(
            first_name="Alex",
            last_name="Morgan",
            job_title="Administrator",
            email="alex@example.com",
            password="пароль" * 13,
            password_confirmation="пароль" * 13,
        )


def test_email_verification_digest_does_not_store_raw_token():
    token = "one-time-secret-verification-token"

    digest = _token_digest(token)

    assert digest != token
    assert len(digest) == 64


def test_verification_email_uses_fragment_for_token():
    subject, body = _verification_email("Alex", "test-token")

    assert "ESSENTYS" in subject
    assert "/essentys/verify-email#token=test-token" in body

class FakeRegistrationRedis:
    def __init__(self):
        self.values = {}
        self.expirations = {}

    async def incr(self, key):
        self.values[key] = self.values.get(key, 0) + 1
        return self.values[key]

    async def expire(self, key, seconds):
        self.expirations[key] = seconds
        return True


@pytest.mark.asyncio
async def test_essentys_registration_rate_limit_allows_attempts_within_limit():
    redis = FakeRegistrationRedis()

    await _increment_registration_limit(redis, "registration:test", limit=2)
    await _increment_registration_limit(redis, "registration:test", limit=2)

    assert redis.values["registration:test"] == 2
    assert redis.expirations["registration:test"] == 3600


@pytest.mark.asyncio
async def test_essentys_registration_rate_limit_rejects_excess_attempts():
    redis = FakeRegistrationRedis()
    await _increment_registration_limit(redis, "registration:test", limit=1)

    from fastapi import HTTPException

    with pytest.raises(HTTPException) as exc_info:
        await _increment_registration_limit(redis, "registration:test", limit=1)

    assert exc_info.value.status_code == 429
