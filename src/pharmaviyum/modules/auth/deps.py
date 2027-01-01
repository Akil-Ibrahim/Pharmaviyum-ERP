"""FastAPI dependencies for authentication.

Provides reusable dependency functions for:
- Getting current user from JWT token
- Requiring active user
- Requiring superuser privileges
- Database session
"""

import hashlib
from datetime import UTC, datetime
from typing import Annotated

from fastapi import Depends, HTTPException, status
from fastapi.security import OAuth2PasswordBearer
from sqlalchemy import or_, select
from sqlalchemy.ext.asyncio import AsyncSession

from ...core.oauth2 import decode_access_token
from ...models.user import User
from ...shared.core.database import get_session
from ...redis_client import get_redis

oauth2_scheme = OAuth2PasswordBearer(tokenUrl="/api/v1/auth/token")
SessionDep = Annotated[AsyncSession, Depends(get_session)]


async def get_current_user(
    session: SessionDep,
    token: Annotated[str, Depends(oauth2_scheme)],
) -> User:
    """Extract and validate an access token, then load the canonical user."""
    credentials_exception = HTTPException(
        status_code=status.HTTP_401_UNAUTHORIZED,
        detail="Could not validate credentials",
        headers={"WWW-Authenticate": "Bearer"},
    )

    payload = decode_access_token(token)
    if payload is None:
        raise credentials_exception

    subject = payload.get("sub")
    if not subject:
        raise credentials_exception

    user = None
    try:
        user_id = int(subject)
    except TypeError:
        user_id = None
    except ValueError:
        user_id = None

    if user_id is not None:
        user = await session.get(User, user_id)

    # Keep compatibility with legacy tokens whose subject was username/email.
    if user is None:
        result = await session.execute(
            select(User).where(
                or_(User.username == str(subject), User.email == str(subject))
            )
        )
        user = result.scalar_one_or_none()

    if user is None:
        raise credentials_exception

    return user


async def get_current_active_user(
    current_user: Annotated[User, Depends(get_current_user)],
) -> User:
    """Ensure the authenticated user is active."""
    if not current_user.is_active:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Inactive user",
        )
    return current_user


async def get_current_active_superuser(
    current_user: Annotated[User, Depends(get_current_active_user)],
) -> User:
    """Ensure the authenticated user is an active superuser."""
    if not current_user.is_superuser:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="The user doesn't have enough privileges",
        )
    return current_user


async def get_current_verified_user(
    current_user: Annotated[User, Depends(get_current_active_user)],
    token: Annotated[str, Depends(oauth2_scheme)],
) -> User:
    """Require a verified email for ESSENTYS-only protected operations."""
    if current_user.email_verified_at is None:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Email verification is required for ESSENTYS access",
        )
    if current_user.email_verified_at > datetime.now(UTC):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Email verification state is invalid",
        )

    payload = decode_access_token(token)
    expires_at = payload.get("exp") if payload else None
    if not isinstance(expires_at, int):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Could not validate credentials",
            headers={"WWW-Authenticate": "Bearer"},
        )
    token_digest = hashlib.sha256(token.encode("utf-8")).hexdigest()
    redis = await get_redis()
    if await redis.get(f"essentys:access-revoked:{token_digest}"):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="ESSENTYS session has been revoked",
            headers={"WWW-Authenticate": "Bearer"},
        )
    return current_user


CurrentUser = Annotated[User, Depends(get_current_active_user)]
CurrentVerifiedUser = Annotated[User, Depends(get_current_verified_user)]
CurrentSuperuser = Annotated[User, Depends(get_current_active_superuser)]
