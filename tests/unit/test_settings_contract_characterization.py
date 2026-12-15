"""Characterization tests for the existing settings contracts.

These tests intentionally capture current behavior before any consolidation.
They are not an endorsement of the current cross-module precedence rules.
"""

from pydantic import SecretStr

from src.pharmaviyum.ai.config import PgVectorSettings
from src.pharmaviyum.config import Settings as RootSettings
from src.pharmaviyum.core.config import Settings as CoreSettings
from src.pharmaviyum.shared.core.config import Settings as SharedCoreSettings


def test_root_secret_alias_precedence_is_legacy_first() -> None:
    settings = RootSettings(
        _env_file=None,
        ENVIRONMENT="development",
        SECRET_KEY="canonical-secret-value",
        API_SECRET_KEY="legacy-secret-value",
    )

    assert settings.SECRET_KEY == "legacy-secret-value"
    assert settings.API_SECRET_KEY == "legacy-secret-value"


def test_core_secret_alias_precedence_is_secret_key_first() -> None:
    settings = CoreSettings(
        _env_file=None,
        ENVIRONMENT="development",
        SECRET_KEY="canonical-secret-value",
        API_SECRET_KEY="legacy-secret-value",
    )

    assert settings.SECRET_KEY == "canonical-secret-value"
    assert settings.API_SECRET_KEY == "legacy-secret-value"


def test_root_settings_environment_names_are_case_insensitive(
    monkeypatch,
) -> None:
    monkeypatch.delenv("PROJECT_NAME", raising=False)
    monkeypatch.setenv("project_name", "lowercase-root-name")

    settings = RootSettings(_env_file=None)

    assert settings.PROJECT_NAME == "lowercase-root-name"


def test_core_settings_environment_names_are_case_sensitive(
    monkeypatch,
) -> None:
    monkeypatch.delenv("APP_NAME", raising=False)
    monkeypatch.setenv("app_name", "lowercase-core-name")

    settings = CoreSettings(_env_file=None)

    assert settings.APP_NAME == "Pharmaviyum ERP"


def test_pgvector_dsn_prefers_explicit_alias_and_uses_libpq_normalization() -> None:
    settings = PgVectorSettings(
        _env_file=None,
        PGVECTOR_DATABASE_URL=SecretStr(
            "postgresql+asyncpg://user:password@db:5432/app"
            "?sslmode=require&channel_binding=require"
        ),
        DATABASE_URL=SecretStr("postgresql://fallback:password@db:5432/fallback"),
    )

    normalized = settings.database_url.get_secret_value()

    assert normalized.startswith("postgresql://user:password@db:5432/app")
    assert "sslmode=require" in normalized
    assert "channel_binding" not in normalized


def test_root_database_url_uses_asyncpg_normalization() -> None:
    settings = RootSettings(
        _env_file=None,
        ENVIRONMENT="development",
        DATABASE_URL=(
            "postgres://user:password@db:5432/app"
            "?sslmode=require&channel_binding=require"
        ),
    )

    assert settings.DATABASE_URL.startswith(
        "postgresql+asyncpg://user:password@db:5432/app"
    )
    assert "ssl=require" in settings.DATABASE_URL
    assert "sslmode=" not in settings.DATABASE_URL
    assert "channel_binding" not in settings.DATABASE_URL


def test_shared_core_settings_environment_names_are_case_sensitive(
    monkeypatch,
) -> None:
    monkeypatch.delenv("LOG_LEVEL", raising=False)
    monkeypatch.setenv("log_level", "DEBUG")

    settings = SharedCoreSettings(_env_file=None)

    assert settings.LOG_LEVEL == "INFO"
