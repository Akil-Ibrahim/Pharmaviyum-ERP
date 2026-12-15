# Backend File Ownership Map

**Status:** initial evidence-based inventory; not a complete per-file dependency graph.  
**Branch:** `docs/simplify-documentation-index-2026-12-15`  
**Scope:** Python backend package `src/pharmaviyum/`.  
**Related:** [Architecture audit](./BACKEND_ARCHITECTURE_AUDIT.md) · [Dependency map](./BACKEND_DEPENDENCY_MAP.md) · [Target structure](./REPOSITORY_TARGET_STRUCTURE.md) · [Russian version](./BACKEND_FILE_OWNERSHIP_MAP.ru.md)

## 1. Purpose and rules

This map records current locations, observed responsibility, proposed logical ownership, dependencies visible in inspected imports, and safe next actions. A target path is a proposal, not authorization to move a file.

**Action vocabulary**
- **KEEP** — location is appropriate for the current responsibility.
- **MOVE (planned)** — responsibility belongs elsewhere in the target architecture; move only after consumer/import/test inventory.
- **CONSOLIDATE (planned)** — competing implementations or abstractions need an explicit owner.
- **DEPRECATE (planned)** — compatibility facade or legacy surface; remove only after usage is proven absent.
- **INVESTIGATE** — evidence is insufficient to choose safely.

## 2. Current package inventory

The inspected branch contains 361 files below `src/pharmaviyum/`. Top-level counts:

| Current directory | Files | Initial interpretation |
|---|---:|---|
| `ai/` | 87 | AI integration, orchestration and retrieval |
| `api/` | 43 | HTTP/WebSocket transport and endpoint composition |
| `core/` | 36 | Cross-cutting runtime, security and infrastructure concerns |
| `models/` | 27 | ORM entities |
| `shared/` | 20 | Shared compatibility and cross-cutting code |
| `services/` | 17 | Application/domain service implementations |
| `db/` | 17 | Database base, migration config, seeds and persistence utilities |
| `schemas/` | 14 | Pydantic/API data contracts |
| `modules/` | 13 | Partial capability modules (auth, notifications) |
| `cqrs/` | 6 | Commands, queries and event store |
| `events/` | 6 | Event bus, publishers and subscribers |
| `application/` | 3 | Ports/protocol abstractions |
| `repositories/` | 2 | Feature-specific repository implementation |

Counts are a snapshot of file placement on this branch. They do not establish runtime usage, completeness, quality, or whether a module is safe to relocate.

## 3. Ownership decisions by current area

| Current path | Observed responsibility | Proposed logical owner | Action |
|---|---|---|---|
| `api/v1/**` | HTTP endpoints and router composition | `modules/<capability>/api` (transport adapters) | MOVE (planned) |
| `api/websocket/**` | WebSocket transport, channels and handlers | `platform/realtime` or capability-owned adapters | INVESTIGATE |
| `api/dependencies.py`, `api/exceptions.py`, `api/middleware.py` | API-level shared concerns | `bootstrap/http` or `platform/http` | INVESTIGATE |
| `models/**` | SQLAlchemy ORM entities across business areas | owning capability's `infrastructure/persistence/models` | MOVE (planned) |
| `schemas/**` | Pydantic request/response contracts | owning capability's `api/schemas` or application contracts | MOVE (planned) |
| `services/**` | mixed service implementations (patient, ERP, catalog, outbox, cache, event bus, RAG) | split by capability; technical adapters in platform | CONSOLIDATE |
| `repositories/**` | patient persistence implementation | patient capability persistence adapter | MOVE (planned) |
| `core/repository.py` | generic SQLAlchemy repository base | `platform/persistence` if retained | INVESTIGATE |
| `db/repository.py` | second generic async repository abstraction | compare with `core/repository.py` and usage | CONSOLIDATE |
| `application/ports/**` | repository and ERP protocols | application layer of owning capability | KEEP concept; relocate by owner |
| `modules/auth/**` | partial authentication feature | `modules/identity` or retained `modules/auth` with explicit scope | INVESTIGATE |
| `modules/notifications/**` | notification schemas only | notifications capability | KEEP concept; complete only when justified |
| `cqrs/**` | order command/query and event-store abstractions | owning capability application layer | INVESTIGATE |
| `events/**`, `shared/events/**`, `services/event_bus.py` | overlapping event infrastructure | one platform eventing implementation plus capability events | CONSOLIDATE |
| `core/**`, `shared/core/**` | overlapping config, DB facades, logging, metrics, lifecycle and other runtime utilities | `platform/**` and `bootstrap/**` | CONSOLIDATE |
| `db/base.py`, `db/session.py`, `database.py` | database metadata/session/engine ownership | `platform/persistence` | KEEP one canonical owner; map consumers first |
| `db/seeds/**` | database seed data | `platform/persistence/seeds` or capability fixtures | INVESTIGATE |
| `ai/**` | AI provider and orchestration code | `ai/**` as a bounded subsystem, with capability-facing ports | KEEP concept; audit internal boundaries |

## 4. Concrete file-level evidence

### 4.1 API router composition and authentication overlap

- `api/v1/router.py` imports `api.v1.auth.router` and several endpoint routers.
- `api/v1/__init__.py` imports the legacy `api.v1.auth.router` and also `modules.auth.routes.login.router` as `modular_auth_router`.
- `api/v1/auth.py` defines registration, token and current-user endpoints.
- `modules/auth/routes/login.py` defines access-token login, refresh, logout and password-recovery/reset endpoints.

**Decision:** both implementations are active candidates in the router composition source, but this inspection does not prove the final mounted route set, route collision behavior, or which frontend calls each path. Export the effective FastAPI route table and compare it with frontend API callers before consolidating. Treat authentication as a production-critical boundary; do not move or delete either implementation yet.

### 4.2 ORM model registration

- `models/__init__.py` explicitly imports a selected set of ORM entities.
- `models/user.py` imports `Base` from `src.pharmaviyum.database`.
- Root Alembic `env.py` imports the models package to populate metadata (see [Architecture audit](./BACKEND_ARCHITECTURE_AUDIT.md)).

**Decision:** maintain a single explicit model-registration mechanism and add a metadata table-set test before moving ORM files into capability packages. Check every model module, not only the exports in `models/__init__.py`.

### 4.3 Patient service/repository/port chain

Inspected imports show:
- `services/patient.py` depends on `application.ports.repositories.PatientRepositoryPort`, patient ORM entity, Pydantic patient schemas, feature flags, metrics, cache and event bus.
- `repositories/patient.py` implements SQLAlchemy persistence and extends `core.repository.BaseRepository`.
- `application/ports/repositories.py` declares `PatientRepositoryPort`, but also imports the ORM `Patient` entity.

**Assessment:** there is a useful beginning of a port/adapter separation, but the application port is coupled to an infrastructure ORM type. The service also reaches directly into cache/event/metrics infrastructure.

**Decision:** map actual construction and injection sites. Define application-facing entities/DTOs and capability-owned ports only if this is justified by the use cases. Keep SQLAlchemy models in the persistence adapter. Do not introduce abstraction layers solely to satisfy a template.

### 4.4 Duplicate generic repository abstractions

- `core/repository.py` defines `BaseRepository` around SQLAlchemy `AsyncSession`.
- `db/repository.py` defines a separate `AsyncRepository` around SQLAlchemy `AsyncSession`.
- `repositories/patient.py` imports `BaseRepository` from `core.repository`.

**Decision:** search all usages and compare behavior (pagination, filtering, transaction ownership, result semantics, typing) before choosing one or keeping both for distinct responsibilities.

## 5. Proposed target ownership examples

These are destination examples, not current paths and not a commitment to create every directory.

```text
src/pharmaviyum/
├── main.py
├── bootstrap/
│   ├── app.py
│   ├── lifespan.py
│   └── routers.py
├── modules/
│   ├── identity/
│   │   ├── api/
│   │   ├── application/
│   │   ├── domain/
│   │   └── infrastructure/
│   ├── patients/
│   │   ├── api/
│   │   ├── application/
│   │   ├── domain/
│   │   └── infrastructure/
│   ├── inventory/
│   ├── dispensing/
│   ├── sales/
│   └── ...
├── platform/
│   ├── persistence/
│   ├── cache/
│   ├── messaging/
│   ├── security/
│   ├── observability/
│   └── http/
└── ai/
```

A capability should own its use cases and business rules. Platform code should provide technical mechanisms, not business policy. API adapters call application use cases; domain code must not depend on FastAPI, SQLAlchemy, Redis clients, or provider SDKs.

## 6. Required repository-wide evidence before file moves

For each candidate file, add the following to a machine-generated or reviewed inventory:

1. All importers (including dynamic imports and string-based plugin registration).
2. Runtime registration sites (router inclusion, dependency injection, event handlers, task registration).
3. Frontend/API consumers and externally documented paths.
4. Tests, fixtures, factories and migration references.
5. Environment variables and configuration keys read.
6. Side effects at import time and startup/shutdown hooks.
7. Persistence model/table identity and Alembic metadata registration.
8. Proposed destination, compatibility shim plan, owner and rollback plan.

Recommended checks in the project environment:
- Search imports and symbol references for every candidate module.
- Build an AST-based import graph and detect cycles.
- Export the effective FastAPI route table and OpenAPI schema.
- Compare frontend generated-client operations with backend routes.
- Run unit/integration/API tests and migration graph checks.
- Add architecture tests for allowed dependency direction before relocation.

## 7. Safe migration gates

A file may move only when all applicable gates pass:

- **G1 — Ownership:** one capability/platform owner is agreed.
- **G2 — Consumers:** static and dynamic consumers are inventoried.
- **G3 — Compatibility:** public route, schema, token, event and DB contracts are unchanged or versioned.
- **G4 — Persistence:** no unintended table rename/drop or Alembic history divergence.
- **G5 — Verification:** relevant tests, lint, typing and OpenAPI diff pass.
- **G6 — Operations:** Docker, CI/CD, deployment commands and observability still resolve.
- **G7 — Rollback:** change is independently revertible.

## 8. Immediate next work

1. Export the actual mounted API route table; resolve auth route duplication and path overlap.
2. Inventory every import of both repository abstractions.
3. Trace patient service construction and repository injection; assess the ORM dependency in the application port.
4. Build the complete configuration and database import consumer maps.
5. Generate a full 361-file CSV/Markdown inventory with importers and target ownership, rather than guessing destinations from filenames.
6. Only then propose the first narrow file-move change.

**No production source files were moved or deleted while preparing this map.**

## 9. Follow-up findings: router composition and configuration authority

### 9.1 Authentication routes share a namespace, but not identical operations

The application factory imports `api_v1_router` from `api/v1/__init__.py` and mounts it without an additional prefix. That aggregator includes:
- `api/v1/auth.py`, whose router prefix is `/api/v1/auth` and currently declares `POST /register`, `POST /token`, and `GET /me`.
- `modules/auth/routes/login.py`, whose router prefix is `/auth`, mounted with an additional `/api/v1` prefix. It declares `POST /login/access-token`, `POST /refresh`, `POST /logout`, `POST /password-recovery/{email}`, and `POST /reset-password/`.

These routers share the `/api/v1/auth` namespace, but the inspected route declarations do **not** show identical method/path pairs. This is therefore overlapping ownership and split authentication contracts, not proven duplicate route registration. The separate `api/v1/router.py` also constructs an `api_router` with a `/api/v1` prefix, but `main.py` mounts the aggregator from `api/v1/__init__.py`; the former appears to be an alternate composition surface and its external consumers still need to be checked.

**Required action:** define one authentication API contract and one owning capability. Until then, preserve both route groups and add route-table tests that assert method, path, operation ID, dependency chain and response schema. Verify frontend callers and token compatibility before consolidation.

### 9.2 Patient-purchase routes are deliberately mounted as aliases

The same `patient_purchases_router` is included once at its own `/patient-purchases` prefix and once more with an additional `/api/v1` prefix. A source comment explicitly says the root path is retained while the canonical API v1 path is exposed. This is an intentional compatibility alias, not automatically a defect.

**Required action:** document which path is canonical, mark the legacy path with a deprecation policy if it is truly legacy, and test both route sets until clients have migrated. Avoid removing either include without consumer evidence.

### 9.3 Configuration has multiple settings authorities

The inspected runtime imports show:
- `main.py` imports `settings` from `ai.config` and uses it for environment, CORS, docs exposure, static-file requirements and server behavior.
- `database.py` imports `settings` from the package-root `config.py` and uses it for the database URL and pool configuration.
- The legacy auth router imports package-root `config.settings` for admin credentials.
- The modular auth login/users modules import `core.config.settings`.

Additionally, `src/pharmaviyum/shared/core/__init__.py` eagerly imports and re-exports `.config.settings`. Python executes this initializer before importing a submodule such as `shared.core.database`, so current modular auth and MCP consumers indirectly instantiate `shared.core.config.Settings`. The inspected consumers use the shared database facade; direct reads from the shared settings object were not found. This is an import-time side effect, not evidence that the shared settings values are authoritative.

All three modules instantiate their own Pydantic settings object. The root config is case-insensitive; core config explicitly sets `case_sensitive=True`; AI config is a separate aggregate with nested provider settings. This creates multiple configuration authorities and potentially inconsistent validation/defaults for the same deployment environment.

**Required action:** build a field-by-field matrix (field name, env alias, default, validation, consumers, secret classification). Decide on one application settings composition root, while keeping provider-specific AI settings as typed sub-settings if appropriate. Do not merge classes blindly: first compare every field and environment alias, then add tests that prove production env parsing is stable.

### 9.4 Database session ownership is currently centralized behind facades

`database.py` creates the async engine, `AsyncSessionLocal` and `get_db`. `db/session.py`, `core/database.py` and `shared/core/database.py` re-export those objects. The inspected facades do not create a second engine/session factory.

**Decision:** retain one engine/session owner. Standardize import paths only after consumers are inventoried; compatibility facades may be needed during a staged migration.

### 9.5 Overlapping configuration fields have materially different defaults

The field declarations reveal that this is not merely duplicated naming:

| Concern | Package-root `config.Settings` | `core.config.Settings` |
|---|---|---|
| Database pool size | 5 | 20 |
| Database max overflow | 5 | 10 |
| Database pool recycle | 1800 seconds | 3600 seconds |
| JWT algorithm field | `JWT_ALGORITHM` | `ALGORITHM` |
| Access-token lifetime | `JWT_ACCESS_TOKEN_EXPIRE_MINUTES = 1440` | `ACCESS_TOKEN_EXPIRE_MINUTES = 60` |
| Refresh-token lifetime | `JWT_REFRESH_TOKEN_EXPIRE_DAYS = 30` | `REFRESH_TOKEN_EXPIRE_DAYS = 7` |
| Redis default | `redis://redis:6379/0` | `redis://localhost:6379/0` |
| CORS field | `ALLOWED_ORIGINS` | `CORS_ORIGINS` |
| Environment parsing | case-insensitive | explicitly case-sensitive |

The application also uses `ai.config.AISettings.environment` in `main.py`, while database setup uses the package-root `DATABASE_URL`. Therefore startup behavior and database behavior may be driven by separate settings instances. The values above are code defaults, not proof of deployed environment values.

**Risk:** a developer can change a setting in one module and see no effect in a runtime path that imports another module. Defaults can also diverge between local, test and production execution. Token lifetime and DB pool differences are security/operations-sensitive and must not be silently normalized.

**Next verification:** locate every import of all three settings objects, record the exact field read at each call site, inspect environment aliases/validators, and add tests asserting that one supplied environment produces one coherent effective configuration. Review token expiry policy explicitly with the auth contract owner.
