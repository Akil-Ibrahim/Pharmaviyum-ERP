# Backend Settings Consumer and Contract Map

**Status:** Source-level consumer map; no deployed values or secrets were inspected.  
**Reviewed revision:** `cea1c81136ed689a0758c37ef0413a2904267c36`  
**Date:** 2026-12-15  
**Related audit:** [Backend Settings configuration audit](./BACKEND_SETTINGS_CONFIGURATION_AUDIT.md)

## Purpose

The companion configuration audit identifies four independently instantiated settings roots, including the shared-core settings object created as an import-time side effect. This document maps the important runtime consumers and records concrete cross-root contract conflicts that must be resolved before consolidation.

A GitHub code-search result is an inventory aid, not proof that every dynamic access or indirect import has been found. The paths below are verified source references, not an exhaustive generated dependency graph.

## Runtime consumer map

| Concern | Settings authority currently read | Runtime consumers | Contract implication |
|---|---|---|---|
| Shared-core settings and logging | Shared `shared.core.config.settings` | `shared/core/__init__.py`; `shared/core/logging.py::setup_logging` | `shared.core.logging` reads `settings.LOG_LEVEL` and configures the root logger when the module is imported. This is an active configuration consumer and an import-time side effect. |
| SQLAlchemy application engine | Root `config.settings` | `database.py`; compatibility exports in `core/database.py` and `db/session.py` | Root DB URL and pool fields govern the shared engine. Core DB defaults do not configure this engine. |
| Shared Redis client | Root `config.settings` | `redis_client.py` | Root Redis URL, max connections and socket timeouts configure the app client. |
| Redis health probe | Core `core.config.settings` | `core/health.py::check_redis` | Probe can target a different Redis endpoint from the shared app client when effective values differ. |
| Celery ingestion broker/backend | Core `core.config.settings` | `ai/mortarium_rag/ingestion/celery_app.py` | Worker broker can target a different Redis endpoint from the app Redis client. |
| LangGraph checkpointer | AI `ai.config.settings.pgvector.database_url` | `ai/dependencies.py` | Uses a separate DSN with `PGVECTOR_DATABASE_URL` then `DATABASE_URL` alias precedence. |
| Legacy HTTP JWT | Root `config.settings` | `core/oauth2.py`, `api/v1/auth.py` | Uses `API_SECRET_KEY` and `JWT_ALGORITHM`; token lifetime comes from legacy fields. |
| Modular auth JWT | Core `core.config.settings` | `core/security.py`, `core/security/__init__.py`, modular auth routes | Uses `SECRET_KEY` and `ALGORITHM`; separate access/refresh lifetimes and token-type claims. |
| WebSocket JWT | Root `config.settings` | `api/websocket/auth.py` | Uses root `API_SECRET_KEY` but hard-codes `HS256`, rather than reading `JWT_ALGORITHM`. |
| FastAPI app environment/CORS/lifecycle | AI `ai.config.settings` | `main.py` | Application environment and CORS are independent from root/core environment fields. |
| Core environment/logging/metrics | Core `core.config.settings` | `core/logging.py`, `core/metrics.py`, `core/health.py`, `core/lifecycle.py` | Operational metadata can differ from the app lifecycle environment. |
| CORS middleware helper | Root `config.settings` | `middleware/cors.py` | There is a second CORS configuration surface; verify whether this helper is mounted on the canonical app path. |
| AI provider/RAG/MCP/telemetry | AI `ai.config.settings` | `ai/dependencies.py`, `api/v1/monitoring.py`, `observability/opentelemetry.py`, RAG tasks | Nested provider settings are domain-specific; do not flatten secrets or provider-specific values into generic settings. |
| Email, object storage, POS integration, Celery retry | Core `core.config.settings` | `core/email_config.py`, `storage/object_storage.py`, `core/health.py`, Celery app | These are core-owned integration settings; preserve their validation and TLS constraints. |

## Verified contract conflicts

### 1. Secret alias precedence can split JWT signing keys

The root settings validator selects:

`API_SECRET_KEY or SECRET_KEY`

and then writes the selected value back to both attributes.

The core settings validator selects `SECRET_KEY` first and copies `API_SECRET_KEY` only when `SECRET_KEY` is absent.

Therefore, if an environment supplies both variables with different values:

- Legacy JWT signing/verification uses the root-selected `API_SECRET_KEY`.
- Modular JWT signing/verification uses the core-selected `SECRET_KEY`.

The same process can consequently have two signing keys despite both settings classes supporting compatibility between the variable names. This is a source-level deterministic precedence conflict, not evidence that the current deployment has conflicting values.

**Required contract:** one canonical secret variable and one explicit compatibility precedence rule, covered by tests before migration. Never log either value.

### 2. Redis clients, health checks and workers can target different endpoints

- `redis_client.py` creates the shared app connection pool from root `REDIS_URL`.
- `core/health.py::check_redis` creates its own probe client from core `REDIS_URL`.
- `ai/mortarium_rag/ingestion/celery_app.py` configures Celery broker and backend from core `REDIS_URL`.

Root default is `redis://redis:6379/0`; core default is `redis://localhost:6379/0`.

If the effective values diverge, a healthy readiness probe does not necessarily prove that the app's shared Redis client or Celery broker is healthy. The health endpoint may validate a different service/database.

**Required contract:** a single canonical Redis endpoint for the shared app, health probe and worker broker unless an explicitly documented separate topology is intended. If separate endpoints are intended, health checks must identify and probe each dependency independently.

### 3. WebSocket token algorithm is not aligned with the legacy JWT setting

Legacy HTTP JWT uses `JWT_ALGORITHM`. WebSocket token validation hard-codes `HS256`.

If the configured legacy algorithm changes, HTTP and WebSocket validation may diverge. This is a code-path inconsistency; do not change it without verifying all issued tokens and clients.

**Required contract:** centralize token verification policy or explicitly document a separate WebSocket token contract and test it.

### 4. AI checkpointer and application database use separate DSN resolution

The application engine uses root `DATABASE_URL` and asyncpg normalization. The LangGraph checkpointer uses `PgVectorSettings.database_url`, whose aliases prefer `PGVECTOR_DATABASE_URL` and then `DATABASE_URL`, and normalizes for psycopg/libpq.

This split can be intentional because the checkpointer uses a different driver, but the target database and schema ownership must be explicit. Do not assume that sharing the `DATABASE_URL` fallback guarantees both clients use identical effective endpoints when `PGVECTOR_DATABASE_URL` is set.

**Required contract:** document whether checkpointer and application data share one database, and validate both DSNs independently without exposing credentials.

## Additional implementation notes

- `shared/core/__init__.py` eagerly imports the shared settings object and `shared.core.logging`. The logging module reads `settings.LOG_LEVEL` and calls `setup_logging()` at import time, configuring the process root logger. Importing a shared-core submodule can therefore trigger logging configuration as a side effect.
- `core/database.py` re-exports the shared engine/session factory from `database.py`; core `DB_POOL_SIZE`, `DB_MAX_OVERFLOW` and `DB_POOL_RECYCLE` are not the settings that configure that engine.
- `main.py` uses AI settings for app-level environment/CORS/lifecycle behavior, while `/version` exposes core and root environment/debug fields as separate values. This endpoint is evidence of multiple authorities, not a guarantee that those fields are safe to expose indefinitely.
- Root CORS middleware and AI app CORS configuration are separate surfaces. Confirm which one is actually mounted before removing either.
- The AI settings tree contains nested provider-specific configuration. Keep provider API keys as `SecretStr` and never serialize settings objects into logs or diagnostics.
- Settings and several infrastructure objects are instantiated at import time. Tests that change environment variables after imports can be misleading unless the modules/settings are reloaded in an isolated process.

## Test plan before any consolidation

1. Instantiate root and core settings in isolated subprocesses with both `SECRET_KEY` and `API_SECRET_KEY` set to distinct sentinel values; assert the intended canonical precedence and verify no value is printed.
2. Test root/core/AI case-sensitivity and alias precedence using exact environment variable spellings.
3. Assert that app Redis, health probe and Celery broker use the same intended endpoint (or explicitly model distinct endpoints).
4. Test WebSocket and HTTP JWT verification against the same configured algorithm and the supported token contract.
5. Test application engine and LangGraph checkpointer DSN normalization independently, including SSL query parameters and driver-specific handling.
6. Add safe configuration diagnostics that expose only environment name, source/presence flags and non-sensitive normalized options. Never expose passwords, full DSNs, API keys, JWT secrets or patient data.
7. Run the tests in CI, then validate Demo using read-only health checks before considering any Production release.

## Source references reviewed

- `src/pharmaviyum/config.py`
- `src/pharmaviyum/core/config.py`
- `src/pharmaviyum/ai/config.py`
- `src/pharmaviyum/database.py`, `src/pharmaviyum/core/database.py`, `src/pharmaviyum/db/session.py`
- `src/pharmaviyum/redis_client.py`, `src/pharmaviyum/core/health.py`
- `src/pharmaviyum/ai/mortarium_rag/ingestion/celery_app.py`, `src/pharmaviyum/ai/dependencies.py`
- `src/pharmaviyum/core/oauth2.py`, `src/pharmaviyum/core/security.py`, `src/pharmaviyum/core/security/__init__.py`
- `src/pharmaviyum/api/websocket/auth.py`, `src/pharmaviyum/main.py`, `src/pharmaviyum/api/v1/endpoints/health.py`

This is a source snapshot, not a statement about live environment values. Revalidate against the target commit before implementation changes.
