"""ESSENTYS account registration and email verification endpoints."""

import hashlib
import html
import secrets
from datetime import UTC, datetime, timedelta
from typing import Annotated

from fastapi import (
    APIRouter,
    BackgroundTasks,
    Depends,
    HTTPException,
    Request,
    status,
)
from pydantic import (
    BaseModel,
    EmailStr,
    Field,
    field_validator,
    model_validator,
)
from sqlalchemy import or_, select, update
from sqlalchemy.exc import IntegrityError
from sqlalchemy.ext.asyncio import AsyncSession
from redis.asyncio import Redis

from src.pharmaviyum.core.config import settings
from src.pharmaviyum.core.oauth2 import decode_access_token
from src.pharmaviyum.models.user import User
from src.pharmaviyum.modules.auth.deps import CurrentVerifiedUser, oauth2_scheme
from src.pharmaviyum.modules.auth.security import get_password_hash
from src.pharmaviyum.modules.auth.utils import send_email
from src.pharmaviyum.redis_client import get_redis
from src.pharmaviyum.shared.core.database import get_session

router = APIRouter(prefix="/essentys/auth", tags=["ESSENTYS authentication"])
SessionDep = Annotated[AsyncSession, Depends(get_session)]


class EssentysRegistrationRequest(BaseModel):
    first_name: str = Field(min_length=1, max_length=100)
    last_name: str = Field(min_length=1, max_length=100)
    job_title: str = Field(min_length=1, max_length=150)
    email: EmailStr
    password: str = Field(min_length=12, max_length=100)
    password_confirmation: str = Field(min_length=12, max_length=100)

    @field_validator("first_name", "last_name", "job_title")
    @classmethod
    def validate_profile_text(cls, value: str) -> str:
        normalized = value.strip()
        if not normalized:
            raise ValueError("This field must not be blank")
        return normalized

    @field_validator("password", "password_confirmation")
    @classmethod
    def validate_bcrypt_input(cls, value: str) -> str:
        if len(value.encode("utf-8")) > 72:
            raise ValueError("Password must not exceed 72 UTF-8 bytes")
        return value

    @model_validator(mode="after")
    def validate_password_confirmation(self) -> "EssentysRegistrationRequest":
        if self.password != self.password_confirmation:
            raise ValueError("Passwords do not match")
        return self


class RegistrationAccepted(BaseModel):
    message: str


class EmailVerificationRequest(BaseModel):
    token: str = Field(min_length=32, max_length=256)


class ResendVerificationRequest(BaseModel):
    email: EmailStr


class EssentysAccountResponse(BaseModel):
    id: int
    first_name: str | None
    last_name: str | None
    job_title: str | None
    email: EmailStr
    email_verified_at: datetime


async def _increment_registration_limit(redis: Redis, key: str, limit: int) -> None:
    """Increment a fixed-window registration counter and reject excess attempts."""
    attempts = await redis.incr(key)
    if attempts == 1:
        await redis.expire(key, 3600)
    if attempts > limit:
        raise HTTPException(
            status_code=status.HTTP_429_TOO_MANY_REQUESTS,
            detail="Too many registration attempts. Please try again later.",
            headers={"Retry-After": "3600"},
        )


def _token_digest(token: str) -> str:
    return hashlib.sha256(token.encode("utf-8")).hexdigest()


def _verification_email(first_name: str, token: str) -> tuple[str, str]:
    app_url = settings.ESSENTYS_APP_URL.rstrip("/")
    verification_url = f"{app_url}/essentys/verify-email#token={token}"
    safe_name = html.escape(first_name)
    safe_url = html.escape(verification_url, quote=True)
    subject = "Verify your ESSENTYS email address"
    body = f"""
    <!doctype html>
    <html><body>
      <h2>Welcome to ESSENTYS, {safe_name}</h2>
      <p>Confirm your email address to activate access to ESSENTYS.</p>
      <p><a href="{safe_url}">Verify email address</a></p>
      <p>This link expires in 24 hours and can only be used once.</p>
      <p>If you did not create this account, you can ignore this message.</p>
    </body></html>
    """
    return subject, body


@router.post(
    "/register",
    response_model=RegistrationAccepted,
    status_code=status.HTTP_202_ACCEPTED,
)
async def register_essentys_account(
    payload: EssentysRegistrationRequest,
    session: SessionDep,
    background_tasks: BackgroundTasks,
    request: Request,
) -> RegistrationAccepted:
    """Create a standard user account and send a one-time email verification link."""
    if not settings.EMAILS_ENABLED:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Email verification is temporarily unavailable",
        )

    email = str(payload.email).strip().lower()
    client_host = request.client.host if request.client is not None else "unknown"
    ip_digest = _token_digest(client_host)
    email_digest = _token_digest(email)
    try:
        redis = await get_redis()
        await _increment_registration_limit(
            redis, f"essentys:registration:ip:{ip_digest}", limit=10
        )
        await _increment_registration_limit(
            redis, f"essentys:registration:email:{email_digest}", limit=3
        )
    except HTTPException:
        raise
    except Exception as exc:
        # Registration must fail closed when its abuse-control store is unavailable.
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Registration is temporarily unavailable. Please try again later.",
        ) from exc

    existing = await session.scalar(
        select(User).where(or_(User.email == email, User.username == email))
    )
    if existing is not None:
        # Keep the response identical for existing and newly registered addresses.
        return RegistrationAccepted(
            message="If registration can be completed, a verification email will be sent."
        )

    token = secrets.token_urlsafe(32)
    now = datetime.now(UTC)
    full_name = f"{payload.first_name} {payload.last_name}"[:200]
    username = f"essentys_{hashlib.sha256(email.encode('utf-8')).hexdigest()[:32]}"
    user = User(
        email=email,
        username=username,
        full_name=full_name,
        first_name=payload.first_name.strip(),
        last_name=payload.last_name.strip(),
        job_title=payload.job_title.strip(),
        hashed_password=get_password_hash(payload.password),
        is_active=True,
        is_superuser=False,
        email_verification_token_hash=_token_digest(token),
        email_verification_expires_at=now + timedelta(hours=24),
    )
    session.add(user)
    try:
        await session.commit()
    except IntegrityError:
        await session.rollback()
        return RegistrationAccepted(
            message="If registration can be completed, a verification email will be sent."
        )

    subject, body = _verification_email(user.first_name or "", token)
    background_tasks.add_task(send_email, email, subject, body)
    return RegistrationAccepted(
        message="If registration can be completed, a verification email will be sent."
    )


@router.post("/verify-email", response_model=RegistrationAccepted)
async def verify_essentys_email(
    payload: EmailVerificationRequest,
    session: SessionDep,
) -> RegistrationAccepted:
    """Consume a single-use, expiring email-verification token."""
    now = datetime.now(UTC)
    result = await session.execute(
        update(User)
        .where(
            User.email_verification_token_hash == _token_digest(payload.token),
            User.email_verification_expires_at > now,
            User.email_verified_at.is_(None),
        )
        .values(
            email_verified_at=now,
            email_verification_token_hash=None,
            email_verification_expires_at=None,
        )
        .returning(User.id)
    )
    user_id = result.scalar_one_or_none()
    if user_id is None:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Verification link is invalid or expired",
        )
    await session.commit()
    return RegistrationAccepted(message="Email address verified successfully.")


@router.post("/resend-verification", response_model=RegistrationAccepted)
async def resend_essentys_verification(
    payload: ResendVerificationRequest,
    session: SessionDep,
    background_tasks: BackgroundTasks,
) -> RegistrationAccepted:
    """Resend verification using an opaque response and per-email cooldown."""
    generic_message = (
        "If the account exists and still needs verification, "
        "a verification email will be sent."
    )
    if not settings.EMAILS_ENABLED:
        return RegistrationAccepted(message=generic_message)

    email = str(payload.email).strip().lower()
    redis = await get_redis()
    email_digest = _token_digest(email)
    cooldown_key = f"essentys:verification-resend:cooldown:{email_digest}"
    hourly_key = f"essentys:verification-resend:hour:{email_digest}"
    allowed = await redis.set(cooldown_key, "1", ex=60, nx=True)
    if not allowed:
        return RegistrationAccepted(message=generic_message)

    attempts = await redis.incr(hourly_key)
    if attempts == 1:
        await redis.expire(hourly_key, 3600)
    if attempts > 5:
        return RegistrationAccepted(message=generic_message)

    user = await session.scalar(
        select(User).where(
            User.email == email,
            User.is_active.is_(True),
        )
    )
    if user is None or user.email_verified_at is not None:
        return RegistrationAccepted(message=generic_message)

    token = secrets.token_urlsafe(32)
    now = datetime.now(UTC)
    user.email_verification_token_hash = _token_digest(token)
    user.email_verification_expires_at = now + timedelta(hours=24)
    session.add(user)
    await session.commit()

    subject, body = _verification_email(user.first_name or "", token)
    background_tasks.add_task(send_email, email, subject, body)
    return RegistrationAccepted(message=generic_message)


@router.get("/me", response_model=EssentysAccountResponse)
async def read_essentys_account(
    current_user: CurrentVerifiedUser,
) -> EssentysAccountResponse:
    """Return the ESSENTYS profile only after email verification."""
    assert current_user.email_verified_at is not None
    return EssentysAccountResponse(
        id=current_user.id,
        first_name=current_user.first_name,
        last_name=current_user.last_name,
        job_title=current_user.job_title,
        email=current_user.email,
        email_verified_at=current_user.email_verified_at,
    )


@router.post("/logout", response_model=RegistrationAccepted)
async def logout_essentys_session(
    current_user: CurrentVerifiedUser,
    token: Annotated[str, Depends(oauth2_scheme)],
) -> RegistrationAccepted:
    """Revoke this bearer token for ESSENTYS endpoints until its expiry."""
    payload = decode_access_token(token)
    expires_at = payload.get("exp") if payload else None
    if not isinstance(expires_at, (int, float)):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Could not validate credentials",
            headers={"WWW-Authenticate": "Bearer"},
        )

    token_digest = _token_digest(token)
    ttl = max(int(expires_at - datetime.now(UTC).timestamp()), 1)
    redis = await get_redis()
    await redis.set(
        f"essentys:access-revoked:{token_digest}",
        "1",
        ex=ttl,
    )
    return RegistrationAccepted(message="ESSENTYS session signed out.")
