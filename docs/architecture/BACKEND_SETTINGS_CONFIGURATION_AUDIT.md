# Backend Settings Configuration Audit

**Status:** Source-level audit; no runtime configuration values were inspected.  
**Reviewed revision:** `e9ccee474dea0ade1c042ec73a472188513933fb` (plus shared-core package initialization verified on the same source tree)  
**Review date:** 2026-12-15  
**Scope:** `src/pharmaviyum/config.py`, `core/config.py`, `shared/core/config.py`, `ai/config.py`, shared-core package initialization, their observed consumers, and the canonical database/session wiring.

## Executive summary

The backend currently has four independently instantiated Pydantic Settings contexts:

| Settings root | Environment parsing | Primary observed responsibility |
|---|---|---|
| `src.pharmaviyum.config.settings` | `.env`; case-insensitive; unknown fields ignored | Canonical SQLAlchemy engine, legacy authentication, Redis client, selected middleware and scripts |
| `src.pharmaviyum.core.config.settings` | `.env`; case-sensitive; unknown fields ignored | Modular authentication/security, email configuration, selected AI/RAG and core services |
| `src.pharmaviyum.shared.core.config.settings` | `.env`; case-sensitive; unknown fields ignored | Shared-core settings object, eagerly instantiated by `shared/core/__init__.py` as a package import side effect; no direct field reads found in inspected consumers |
| `src.pharmaviyum.ai.config.settings` | `.env`; case-insensitive; unknown fields ignored | FastAPI application lifecycle/configuration and AI provider, RAG, MCP and telemetry configuration |

These are not aliases for one configuration object. Each settings module constructs its own `Settings()` / `AISettings()` at import time. In addition, importing `src.pharmaviyum.shared.core.*` executes `shared/core/__init__.py`, which imports and re-exports `shared.core.config.settings` before loading the requested submodule. A single process can therefore hold different values for environment, secret, database URL, Redis URL, CORS and token lifetime.

**Do not consolidate or rename these settings in a mechanical refactor.** First establish the effective environment contract, map every field consumer and preserve authentication, database and AI behavior with tests.

## Runtime wiring observed

### Database

- `src/pharmaviyum/database.py` constructs the process-wide async SQLAlchemy engine from the root settings object: `DATABASE_URL`, `DEBUG`, `DB_POOL_SIZE`, `DB_MAX_OVERFLOW`, `DB_POOL_TIMEOUT` and `DB_POOL_RECYCLE`.
- `src/pharmaviyum/core/database.py` and `src/pharmaviyum/db/session.py` are compatibility exports of that same engine/session factory. They do not construct an engine from `core.config.settings`.
- The root settings normalize PostgreSQL URLs for asyncpg, translate `sslmode` to `ssl`, and drop `channel_binding`.
- `src/pharmaviyum/ai/config.py` defines a separate `PgVectorSettings.database_url`, with alias precedence `PGVECTOR_DATABASE_URL` then `DATABASE_URL`. The AI dependency container uses this value for the LangGraph checkpointer, while the vector store receives the application's shared DB session factory.

This creates two database-connection configuration paths in the AI runtime: the shared application engine and the checkpointer DSN. They may intentionally target the same database, but code defaults and alias rules do not guarantee that they do.

### Authentication and token settings

- Legacy routes in `api/v1/auth.py` and `core/oauth2.py` use the root settings object (`JWT_ALGORITHM`, legacy token fields and root secret compatibility).
- Modular routes in `modules/auth/routes/login.py` and `core/security/__init__.py` use `core.config.settings` (`ALGORITHM`, `ACCESS_TOKEN_EXPIRE_MINUTES`, `REFRESH_TOKEN_EXPIRE_DAYS`, `SECRET_KEY`).
- The root defaults are 1,440 access-token minutes and 30 refresh-token days. Core defaults are 60 minutes and 7 days.
- The two paths have different token payload/validation behavior. Treat them as separate security contracts until route ownership and client usage are reconciled.

Do not infer the effective Production values from these defaults. Environment variables may override them independently.

### Application and AI configuration

- `main.py` imports `ai.config.settings` and uses it for environment-dependent docs exposure, CORS, lifespan failure behavior, logging and static-file setup.
- `ai.dependencies`, monitoring, OpenTelemetry and RAG ingestion consume AI settings for provider selection, credentials, model routing, vector dimensions, RAG controls and telemetry.
- Core settings are consumed by modular auth/security, email delivery, selected rate limiting, AI API/session-memory/RAG behavior, Celery configuration and other core services.
- The root settings are also consumed by the canonical database engine, Redis client, legacy auth, WebSocket auth, selected middleware and operational scripts.
- The health/version endpoint explicitly imports the root, core and AI roots and exposes three separate environment/debug views; shared-core settings are separately instantiated through package initialization. This is useful evidence that the roots are not currently unified; it is not proof that their values agree.

## Material differences in code defaults

| Concern | Root settings | Core settings | Shared-core settings | AI settings |
|---|---|---|---|---|
| Case sensitivity | Insensitive | Sensitive | Sensitive | Insensitive |
| Environment field | `ENVIRONMENT`, string | `ENVIRONMENT`, enum | `ENVIRONMENT`, enum | `environment`, literal |
| DB URL | Local Docker-style default | Localhost default; not used by canonical engine | Localhost default; not used by canonical engine | Nested PgVector DSN, localhost default |
| DB pool | 5 / overflow 5 / timeout 30s / recycle 1800s | 20 / overflow 10 / recycle 3600s; not used by canonical engine | 20 / overflow 10; not used by canonical engine | No application pool |
| Redis URL | `redis://redis:6379/0` | `redis://localhost:6379/0` | `redis://localhost:6379/0` | Nested AI Redis default `redis://localhost:6379/0` |
| JWT algorithm | `JWT_ALGORITHM` | `ALGORITHM` | `ALGORITHM` | Not the primary auth authority |
| Access-token lifetime | 1,440 minutes | 60 minutes | 60 minutes | — |
| Refresh-token lifetime | 30 days | 7 days | Not defined | — |
| CORS | `ALLOWED_ORIGINS` | `CORS_ORIGINS` | `CORS_ORIGINS` | `cors_origins` |

These are source defaults only. They are not a report of deployed environment variables or current Production runtime values.

## Shared-core settings: import-time instantiation

- `src/pharmaviyum/shared/core/__init__.py` imports and re-exports `.config.settings` before importing the shared database facade and other package members.
- Python executes a package initializer before loading a requested submodule. Therefore, importing `src.pharmaviyum.shared.core.database` also instantiates `shared.core.config.Settings()`.
- This is an import-time side effect, not evidence that the shared settings values are authoritative. No direct field reads from this settings object were found in the inspected consumers.
- Do not remove `shared/core/config.py` until package initialization and any compatibility imports are deliberately migrated and tested.

## Configuration hazards and verification gaps

1. **Split environment authority.** Application startup reads the AI environment setting, modular authentication reads the core setting, and legacy authentication reads the root setting. A mismatch can produce different security and operational behavior in one process.
2. **Split JWT contracts.** Legacy and modular authentication use different settings names, defaults and token semantics. Migration must verify all clients, routes, refresh behavior and signing-key continuity.
3. **Split database DSNs.** The application engine uses the root DSN; the AI checkpointer can use the nested PgVector DSN. Verify that the two target the intended database and TLS policy in each environment.
4. **Case-sensitivity mismatch.** The core settings class is case-sensitive while the other two roots are not. Validate actual environment variable spelling and precedence rather than assuming uniform behavior.
5. **Duplicated Redis defaults.** Root, core and AI settings describe different local Redis endpoints. The main Redis client currently reads the root object; AI nested Redis settings are a separate configuration surface.
6. **Configuration is instantiated at import time.** Tests that mutate environment variables after importing modules may observe cached settings objects or already-created clients/engines. Isolated subprocess tests or explicit settings injection are safer for precedence tests.
7. **No deployed values were read.** This audit intentionally does not inspect secrets, environment variable values or FastAPI Cloud configuration.

## Recommended remediation sequence

1. **Inventory:** produce a field-level consumer map (field, module, runtime path, environment variable aliases, default, secret classification).
2. **Observe:** add safe diagnostics that report configuration source/presence and normalized non-secret values without logging credentials, DSNs or patient data.
3. **Contract tests:** test environment alias precedence, case behavior, validation, URL normalization, secret requirements, and intended equality of shared environment values in isolated processes.
4. **Choose authorities:** define one application/runtime settings authority, one database connection authority, and explicit nested AI provider settings. Keep domain-specific settings grouped, but do not duplicate cross-cutting infrastructure values.
5. **Migrate incrementally:** introduce compatibility exports/adapters, migrate one consumer group at a time, and retain old variable aliases for a documented deprecation window.
6. **Verify auth separately:** test legacy and modular login, access-token verification, refresh rotation, logout/revocation, password recovery and signing-key continuity before removing either path.
7. **Verify runtime:** validate Demo first, then Production only through its approved release process. Do not use a code default as evidence of deployed configuration.

## Non-goals

- This document does not claim that any deployed secret, database URL, Redis URL or environment value is incorrect.
- It does not authorize a settings consolidation or authentication rewrite.
- It does not claim Production readiness or complete configuration coverage.
- No application runtime code is changed by this audit.

## Evidence reviewed

- `src/pharmaviyum/config.py`
- `src/pharmaviyum/core/config.py`
- `src/pharmaviyum/shared/core/config.py` and `src/pharmaviyum/shared/core/__init__.py`
- `src/pharmaviyum/ai/config.py`
- `src/pharmaviyum/database.py`, `core/database.py`, `db/session.py`
- `src/pharmaviyum/main.py`, `api/v1/endpoints/health.py`
- `modules/auth/routes/login.py`, `core/security.py`, `core/security/__init__.py`, `api/v1/auth.py`, `core/oauth2.py`
- `ai/dependencies.py`, `ai/mortarium_rag/ingestion/celery_app.py`, `observability/opentelemetry.py`
- GitHub code-search results for imports of all three settings roots

Revalidate this audit after configuration, authentication, database or deployment changes.
