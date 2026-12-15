# Backend Dependency Map

**Status:** Targeted static inventory; not a complete import-graph export  
**Reviewed branch:** `docs/simplify-documentation-index-2026-12-15`  
**Review date:** 2026-12-15  
**Companion:** [Русская версия](./BACKEND_DEPENDENCY_MAP.ru.md)  
**Related audit:** [Backend Architecture Audit](./BACKEND_ARCHITECTURE_AUDIT.md)

> This document records dependencies confirmed through selected source files and repository-scoped code searches. Search results are useful evidence, but they are not a substitute for a complete AST/import graph or runtime route inventory. Absence from search results is not proof of absence when the index or query may be incomplete.

## 1. Purpose and scope

The purpose is to make dependency ownership and transaction boundaries explicit before any structural refactor.

Reviewed areas:
- package inventory: 355 Python files under `src/pharmaviyum/` on the reviewed branch;
- application entry point and API router composition;
- application repository port and patient service/repository;
- application/core/shared/AI settings modules;
- canonical database implementation and compatibility exports;
- both Unit of Work implementations;
- both generic repository abstractions;
- selected API endpoints and authentication modules;
- architecture tests and repository-scoped code-search results.

**Not performed:** full AST import graph generation, full call-graph analysis, dynamic import tracing, route-table execution, complete test suite, type checking, linting or production runtime validation.

## 2. Evidence conventions

| Label | Meaning |
|---|---|
| **Confirmed** | Directly inspected in a source file or exact repository tree. |
| **Search-observed** | Returned by repository-scoped code search. Search coverage can be incomplete. |
| **Inferred** | A reasoned interpretation of confirmed facts; validate before changing code. |
| **Unknown** | Requires a dedicated inspection or runtime check. |

## 3. Package inventory

The reviewed tree contains 355 Python files under `src/pharmaviyum/`. Distribution by first-level package:

| Package / root area | Python files |
|---|---:|
| ai | 87 |
| api | 43 |
| core | 36 |
| models | 27 |
| shared | 20 |
| services | 17 |
| db | 16 |
| schemas | 14 |
| modules | 13 |
| workers | 10 |
| middleware | 7 |
| tasks | 7 |
| cqrs | 6 |
| utils | 6 |
| health | 4 |
| application | 3 |
| archiving | 3 |
| cache | 3 |
| events | 6 |
| Remaining root and smaller packages | 27 |

Counts are based on the reviewed Git tree and its first-level package grouping. They describe file volume, not complexity, ownership or quality.

## 4. High-level dependency map (confirmed paths)

```text
src/pharmaviyum/main.py
  ├── ai.config.settings
  ├── ai.dependencies.ai_container
  ├── api.v1.api_v1_router
  ├── core.health / core.logging / core.static_files
  ├── database.AsyncSessionLocal
  └── observability.opentelemetry

api.v1.__init__
  ├── api.v1.auth
  ├── modules.auth.routes.login
  ├── api.v1.ai / dashboard / orders / users / ...
  └── api.v1.endpoints.patients

api.v1.endpoints.patients
  ├── core.database.get_db
  ├── models.Patient / Pharmacy / Membership / PHIAccessAudit
  ├── modules.auth.deps and tenant resolver
  ├── repositories.PatientRepository
  └── services.PatientService
        └── application.ports.PatientRepositoryPort

database.py
  ├── config.settings
  └── observability.metrics

core.database / db.session / shared.core.database
  └── re-export database.py objects
```

This is a selected dependency map, not an exhaustive graph. The diagram shows imports and ownership seams visible in the inspected files; it does not imply that every call shown is a direct runtime call.

## 5. Findings by dependency boundary

### 5.1 Application settings: three application contexts plus AI configuration

**Confirmed files:**
- `src/pharmaviyum/config.py`
- `src/pharmaviyum/core/config.py`
- `src/pharmaviyum/shared/core/config.py`
- `src/pharmaviyum/ai/config.py`

The first three each define an application-level `Settings` and instantiate a global `settings` object. The AI module defines provider/subsystem settings, including Ollama, Groq, Qwen, OpenAI, Gemini, Redis and pgvector configuration.

**Confirmed consumers:**
- `main.py` imports `settings` from `ai.config`.
- `database.py`, `redis_client.py`, `core/oauth2.py`, and legacy API/auth code import from `config.py`.
- Core health, metrics, logging, security, lifecycle, storage and modular authentication code include imports from `core.config`.
- Repository search did not find direct imports from `shared.core.config` in the current indexed code-search results. This does not prove the module has no dynamic or external consumer.

The settings classes have materially different defaults, field names, case-sensitivity and validation behavior. For example, database pool defaults and token expiry defaults differ. The root settings module validates a production/staging secret with a minimum length; the core and shared settings have their own validation paths.

**Risk:** the effective configuration can depend on which module a component imports. Consolidating by simply replacing import paths can change connection pool sizing, token lifetime, URL normalization or security validation.

**Target policy:**
1. Define one canonical application settings object for shared application identity, environment, security and infrastructure configuration.
2. Keep AI provider credentials and model/runtime tuning in AI subsystem settings.
3. Make AI subsystem settings consume shared infrastructure values through an explicit composition mechanism, rather than silently creating a competing database/Redis configuration.
4. Preserve documented environment-variable aliases during migration.
5. Add profile tests for development, CI, Demo and Production.
6. Keep `shared/core/config.py` until all static, dynamic, test and external references are classified.

### 5.2 Database: one implementation, multiple compatibility paths

**Confirmed:** `database.py` creates the async engine, `AsyncSessionLocal`, declarative `Base`, and `get_db`.

**Confirmed compatibility exports:**
- `core/database.py`
- `db/session.py`
- `shared/core/database.py`

**Search-observed consumers:**
- `main.py` imports `database.AsyncSessionLocal`.
- `dependencies.py` imports `db.session.AsyncSessionLocal`.
- Legacy API handlers import `db.session.get_db`.
- Patient endpoints import `core.database.get_db`.
- Modular authentication dependencies and login routes import `shared.core.database.get_session`.

**Assessment:** engine creation has one implementation owner. The remaining issue is inconsistent import vocabulary and migration state, not multiple independently created engines in the reviewed files.

**Target policy:** use `src.pharmaviyum.database` as the canonical infrastructure implementation for now. Choose one canonical session dependency path and migrate imports incrementally. Keep explicit compatibility re-exports until callers and tests have moved. Add a test preventing new imports from deprecated paths.

### 5.3 Session lifecycle and transaction ownership

**Confirmed:** `database.py` defines the canonical session factory and `get_db` dependency. `dependencies.py` defines another `get_db` function using the same imported session factory and commits after a successful yield, rolling back on exceptions.

**Unknown:** whether the two dependencies have identical behavior in all edge cases, and which is used by every route. The full dependency override/test fixture inventory has not been built.

**Required decision:** transaction ownership must be explicit per workflow. A request-scoped session provider should not silently conflict with an application service or Unit of Work that also commits. For multi-write workflows, the application use case should define the atomic transaction boundary.

### 5.4 Unit of Work: two implementations with different contracts

**Confirmed:**
- `core/uow.py` creates its own session through `core.database.async_session`; it exposes `commit()` and `rollback()`.
- `db/unit_of_work.py` receives an `AsyncSession`; its context manager commits on success and rolls back on exception, then closes the session.
- `db/unit_of_work.py` also exposes `uow_scope()`, which creates a session and yields a Unit of Work.

**Search-observed:** repository code search for `UnitOfWork(` returned the two class definitions, not production constructors. Search for `uow_scope(` returned the helper definition only.

**Assessment:** no production call site was found by the targeted search. This is not proof that there are no dynamic or unindexed consumers.

**Recommendation:** do not choose a winner based on directory name. First verify all references, test coverage and any reflection/import-string use. If neither is used, remove only in a separately reviewed cleanup after proof. If one is required, standardize on caller-provided session ownership and document commit/rollback/close semantics.

### 5.5 Repository abstractions: different APIs, narrow observed use

**Confirmed:**
- `core/repository.py` defines `BaseRepository` with `get_by_id`, `get_all`, `count`, `create`, `update`, `delete`, and `exists`.
- `db/repository.py` defines `AsyncRepository` with `get`, `list`, `add`, and `delete`; it explicitly leaves transaction ownership to the caller.
- `repositories/patient.py` inherits from `BaseRepository`.
- `application/ports/repositories.py` defines `PatientRepositoryPort`, but imports and returns the ORM `Patient` model.
- `services/patient.py` imports the port and receives it in its constructor.

**Search-observed:** `AsyncRepository` appears in `tests/unit/db/test_repository_transaction_boundaries.py`; no production subclass was returned by the targeted search.

**Assessment:** the patient workflow is the clearest demonstrated port/adaptor seam. The generic `AsyncRepository` is currently supported by a focused test, but its production adoption is unproven.

**Recommendation:** retain domain-specific repository contracts for real query requirements. Avoid building a universal repository abstraction. Decide whether the unused generic adapter is a supported foundation or test-only primitive after a full reference inventory.

### 5.6 API layer: direct ORM access is present

**Confirmed examples:**
- `api/v1/endpoints/patients.py` uses `PatientService` and `PatientRepository`, but also performs direct queries for pharmacy/membership scope and writes PHI access audit records.
- `api/v1/orders.py` directly queries `Order`, `Patient` and `PatientPurchase` with tenant-aware query helpers.
- `api/v1/patient_purchases.py` directly queries patient purchases, memberships and PHI audit records.
- `api/v1/users.py` directly queries user/avatar models.
- `api/v1/pharmacy_entities.py` combines API schemas, SQLAlchemy model imports and inventory movement service calls.

**Assessment:** the API layer is not uniformly thin. Some endpoints are transport adapters; others contain application workflow, authorization/query scoping, persistence and audit orchestration.

**Priority:** inventory and migrate high-risk business workflows first (tenant-scoped patient data, PHI access, inventory movement, dispensing and sales). Do not refactor simple read endpoints before understanding the business invariants.

### 5.7 Authentication: two active route modules are composed

**Confirmed:** `api/v1/__init__.py` includes both `api/v1/auth.py` and `modules/auth/routes/login.py`. The modular router is included with an additional `/api/v1` prefix.

**Confirmed:** the modules have different route prefixes, endpoint sets, security helpers and session imports. The modular route uses `core.config`, `core.security`, Redis and `shared.core.database.get_session`; the legacy route uses root `config`, `core.oauth2`, `db.session.get_db`, and its own password context.

**Unknown:** actual route collisions, OpenAPI operation IDs, frontend caller ownership, and which endpoints are relied on by external clients.

**Required next step:** execute/import the FastAPI app in a controlled test environment and export the actual route table and OpenAPI document. Then map each auth route to frontend usage and tests. No auth route should be removed until compatibility and token/password migration behavior are proven.

### 5.8 Router composition: a secondary aggregator exists

**Confirmed:** `main.py` imports `api_v1_router` from `api/v1/__init__.py`. `api/v1/router.py` defines a separate `api_router` and `system_router`; it is not imported by the inspected application entry point.

**Recommendation:** verify all references and test imports before classifying the second aggregator as dead code. Keep one canonical composition root after this verification.


### 5.9 Migration ownership: root Alembic configuration points to the root history

**Confirmed:**
- Root `alembic.ini` sets `script_location = alembic`.
- Root `alembic/env.py` imports `Base` from `src.pharmaviyum.db.base`, imports `src.pharmaviyum.models` to register ORM metadata, and selects the migration database URL through `src.pharmaviyum.db.migration_config`.
- The package tree also contains `src/pharmaviyum/db/migrations/`; its inspected `env.py` is empty (zero-byte file), and the tree includes a separate template and revision files.

**Assessment:** the configured Alembic entry point is the root `alembic/` directory. The nested package migration directory is not selected by the root `alembic.ini`; whether it is referenced by a separate tool, test, or legacy workflow has not been established.

**Risk:** developers may mistake the nested revision files for the active migration history or update the wrong history. Model metadata registration is also coupled to the root env's explicit package import.

**Required action before cleanup:**
1. Search all workflows, scripts, Docker/Ansible commands and developer docs for explicit `src/pharmaviyum/db/migrations` references.
2. Compare revision identifiers and parent links in both locations.
3. Run `uv run alembic heads` and `uv run alembic history` using the root config in a safe environment.
4. Inspect the target database's `alembic_version` only through an authorized, non-destructive read.
5. Decide whether the nested directory is historical, tooling-only or unused; archive/delete it only in a separate reviewed change after proving no consumer.

**Priority:** P0 for migration-path clarity; no migration files should be moved or rewritten during this audit.

## 6. Proposed canonical ownership map

This is a target policy, not a claim that the repository already matches it.

| Concern | Canonical owner (target) | Current evidence / transition |
|---|---|---|
| Application composition | `main.py` + one API composition module | `main.py` uses `api/v1/__init__.py`; secondary router remains to be classified |
| Shared application settings | one canonical app settings module | Three application settings contexts exist |
| AI provider settings | `ai/config.py` | Retain provider-specific typed settings |
| Database engine/session factory | `database.py` | Existing single implementation; compatibility exports remain |
| Request session dependency | one canonical dependency | Multiple `get_db` wrappers/import paths need contract comparison |
| Business workflows | application use cases / module application | Direct ORM workflows remain in selected API endpoints |
| Domain invariants | business capability modules | Full domain ownership map remains open |
| Persistence adapters | module infrastructure / repositories | Current repository layout is mixed |
| Transaction boundary | application use case / explicit UoW | Multiple session/commit conventions exist |
| API schemas | API/module transport layer | Some endpoints combine schema and workflow logic |
| Architecture tests | root `tests/architecture` | Current tests cover selected boundaries only |

## 7. Safe remediation order

### Phase A — establish evidence (no production behavior change)
1. Generate a full AST import graph for all 355 backend Python files at the exact reviewed commit.
2. Generate a runtime route table and OpenAPI snapshot.
3. Enumerate all imports and references to the three settings modules, database aliases, repository classes and UoW classes.
4. Record all transaction commits/rollbacks in API handlers, services, dependencies and workers.
5. Capture current pytest collection and CI commands.

**Exit:** every candidate module is classified as production, test-only, tooling-only, compatibility-only or unreferenced (with evidence).

### Phase B — decide contracts (ADR first)
1. ADR: canonical settings ownership and environment-variable compatibility.
2. ADR: canonical database/session dependency and transaction ownership.
3. ADR: repository contract policy.
4. ADR: authentication route ownership and deprecation.
5. ADR: module/domain ownership for inventory, dispensing, POS and patient records.

**Exit:** ADRs reviewed; migration and rollback plan exists for each breaking boundary.

### Phase C — incremental implementation
1. Add architecture tests for forbidden new imports.
2. Migrate one settings consumer group at a time.
3. Migrate one database compatibility import group at a time.
4. Migrate a single high-risk workflow into an application use case.
5. Remove compatibility exports only after usage reaches zero and CI proves it.

**Exit:** focused regression tests pass, no production route contract changes unexpectedly, and the dependency map is updated.

## 8. Architecture guardrails to add

Start with a small deterministic rule set:

- `domain` code must not import FastAPI, SQLAlchemy, Redis or provider SDKs.
- API handlers must not own multi-step business transactions.
- Production modules must not introduce new imports from deprecated `shared.core` compatibility paths.
- Database engine creation must remain in the canonical database module.
- Application ports must not import FastAPI request types or transport schemas.
- Tenant-scoped query/use-case paths must require an explicit pharmacy scope or a documented superuser policy.
- PHI audit persistence must remain durable and transactionally consistent with the access decision.

Rules should be enforced only after existing exceptions are inventoried and documented.

## 9. Open questions

- What is the exact import graph, including dynamic imports and import strings?
- What is the runtime route table and are there duplicate method/path pairs or operation IDs?
- Which settings object is authoritative for each production subsystem?
- Are the two `get_db` implementations semantically equivalent and which one is used by each route?
- Are Unit of Work classes intentionally dormant, or are there external/dynamic consumers?
- Does the nested `shared/core` package have a formal deprecation plan?
- Which business modules own each model/table and Alembic migration?
- Which transaction boundaries are required for inventory movements, prescription dispensing and POS sales?

## 10. Acceptance criteria

This inventory is ready to be converted into an implementation plan when:
1. The complete import graph and route table are generated from a reproducible commit.
2. Every settings/database/repository/UoW compatibility path has a consumer classification.
3. Transaction ownership is documented for critical workflows.
4. Authentication routes have a route-to-client matrix.
5. Domain ownership is mapped to models, migrations and use cases.
6. Each proposed deletion or move has a zero-consumer proof and a rollback plan.
7. Architecture tests enforce the agreed boundaries.

---

**Disposition:** targeted dependency findings recorded. No production source code, authentication behavior, database schema or deployment configuration was changed by this inventory.


## 11. Supplemental transaction-path evidence (2026-12-15)

**Reviewed branch for this supplement:** `feat/backend-ai-engineering-skills`  
**Method:** read-only inspection of selected source/test files plus repository-scoped code search. This is not a complete AST call graph or runtime dependency-resolution audit.

### 11.1 Dependency identity and wrappers

- `src/pharmaviyum/shared/core/database.py:get_session` is assigned directly to the canonical `database.get_db` function. Imports of that same function object share FastAPI dependency-override identity.
- `src/pharmaviyum/dependencies.py:get_db` is a separate async-generator function using the canonical `AsyncSessionLocal`. Targeted code search did not find application imports of this wrapper; verify before classifying it as unused.
- `src/pharmaviyum/ai/dependencies.py:get_db_session` obtains the factory from `request.app.state.db_session_factory` and commits after successful yield. The application lifespan injects canonical `AsyncSessionLocal`. Targeted search returned the definition but no direct call site.
- Mortarium persistence adapters receive the canonical factory directly. `PgVectorStore.upsert()` commits internally; `DocumentVersionManager.archive_old_versions()` and `rollback_to_version()` also commit internally. The active API ingestion routes dispatch the Celery `ingest_document` task, which uses the canonical `core.database.async_session_factory` alias and `PgVectorStore`, but does not currently call the `IngestionOrchestrator`/`DocumentVersionManager`. The orchestrator is constructed during AI initialization, but targeted search found no `ingest_file()` call site. MCP tools such as patient history also open sessions directly from the same canonical factory alias.

### 11.2 Unit of Work call-site evidence

Targeted code search for `uow_scope`, `UnitOfWork(`, and imports from the two UoW modules returned the definitions but no production constructor/call site. This is evidence of likely dormant abstractions, not proof that dynamic or external consumers do not exist. No UoW implementation should be removed or consolidated until static import/call analysis and runtime route/task coverage are complete.

### 11.3 Transaction commits below route boundaries

- `src/pharmaviyum/modules/auth/crud.py` commits inside `create_user`, `update_user`, and `delete_user`.
- `src/pharmaviyum/modules/auth/routes/users.py` calls those helpers for user create/update/delete flows, while other handlers in the same router also commit directly.
- The canonical request dependency commits after a successful yield. Thus a route/helper that explicitly commits may be followed by a second dependency-level commit on the same session. This is not, by itself, proof of data corruption; it is a redundant and potentially confusing ownership contract that should be simplified only after caller and error-path review.
- POS receipt/checkout/payment and inventory workflows explicitly commit at business-operation boundaries while their injected session dependency also has commit-after-yield behavior. Existing workflow tests cover important rollback/idempotency cases; do not replace those explicit boundaries without preserving the tested behavior.

### 11.4 Existing tests inspected

| Test | Verified focus from source inspection |
|---|---|
| `tests/unit/db/test_repository_transaction_boundaries.py` | Generic repository add/delete flush without committing |
| `tests/integration/test_pos_checkout.py` | Checkout, idempotency, insufficient-stock rollback, FEFO, payment settlement/failure, cancellation |
| `tests/integration/test_inventory_movement_ledger.py` | Inventory movement journal and balance reconciliation |
| `tests/integration/test_outbox_dispatcher.py` | Delivery, retries, ordering, lease fencing, dead-letter behavior |
| `tests/unit/db/test_migration_config.py` | Migration credential selection and fail-closed staging/Production behavior |

The test sources were inspected but not executed during this supplement. The current integration fixture creates and drops schema with `Base.metadata.create_all/drop_all`; it is a test fixture, not a production migration strategy.

### 11.5 Mortarium persistence path

- `src/pharmaviyum/api/v1/ingestion.py` dispatches the Celery `ingest_document` task. The route does not call the initialized `ai_container.ingestion_orchestrator`.
- The active worker in `src/pharmaviyum/ai/mortarium_rag/ingestion/tasks.py` passes `lambda: session` to `PgVectorStore` while also holding an outer `async with session`. The store's `initialize()` and `upsert()` each enter that same returned session as a context manager; `upsert()` commits internally. This nested context ownership is unusual and should be simplified only after checking pinned SQLAlchemy semantics and adding lifecycle tests.
- The constructed `IngestionOrchestrator` has a separate latent consistency risk: it commits `archive_old_versions()` before chunking, embedding, and vector upsert. A failure after archival but before successful upsert can leave previous documents archived without an active replacement. Since no `ingest_file()` caller was found by targeted search, this is not classified as an active production defect.
- The active Celery task does not use the orchestrator's `DocumentVersionManager` or deduplicator. Do not assume document versioning/deduplication is active merely because those helpers are wired into the initialized orchestrator.
- MCP patient-history and pharmacy-operation tools create sessions directly from compatibility aliases of the same canonical factory; patient history commits its PHI access decision inside that session.

**Related tests inspected:** `tests/integration/test_pgvector_schema_migration.py`, `tests/unit/ai/test_pgvector_schema_contract.py`, and `tests/unit/ai/test_mortarium_rag_core_contracts.py`. No inspected test proves atomicity between version archival and vector upsert or retry/idempotency behavior of the active Celery ingestion worker.

### 11.5.1 Existing ingestion-related test coverage

- `tests/unit/test_celery_broker_recovery.py` verifies bounded broker retry configuration and terminal retry exhaustion: the task remains a Celery FAILURE while terminal Redis status and parent-batch accounting are attempted.
- `tests/integration/test_ingestion_batch_progress.py` verifies atomic/idempotent Redis parent counters when the same child result is delivered more than once. This does not establish idempotency of document or vector writes.
- `tests/unit/ai/test_pgvector_schema_contract.py` verifies read-only pgvector schema checks; it does not exercise upsert transaction/session lifecycle.
- No inspected test covers the active worker's successful vector commit followed by failed Redis completion update, source-object deletion followed by retry, stable document/chunk identities across retries, or document-version activation atomicity.

The test files were inspected but not run in this audit.

### 11.6 Active ingestion retry and idempotency window

The active API route dispatches the Celery worker. In the worker, the source `Document` and each `Chunk` receive random UUIDs by default. `PgVectorStore.upsert()` commits rows using `ON CONFLICT (document_id, chunk_index)`. The task then deletes an object-storage source (for object-backed uploads) before updating the Redis job status to `completed`.

This creates a concrete failure window:
1. Vector rows commit successfully.
2. The source object is deleted.
3. The Redis completion update fails.
4. The Celery task catches the exception and retries.
5. The retry can no longer load the deleted source; the database already contains the chunks, but the job may eventually be marked failed.

If a retry occurs after persistence but before source deletion, newly generated document/chunk UUIDs can also evade the existing `(document_id, chunk_index)` conflict key and create duplicate logical content. This is a source-level risk inferred from the inspected control flow; it was not reproduced at runtime.

The inspected `IngestionProgressTracker` stores job JSON and batch counters in Redis with a default 24-hour TTL. Therefore Redis is currently an expiring progress/status store, not a durable ingestion ledger. A worker or operator cannot rely on that status record surviving Redis loss or TTL expiry. If the workflow requires durable recovery, audit history, or reconciliation, introduce a tenant-scoped PostgreSQL ingestion-job ledger and treat Redis as a rebuildable progress projection.

**Required design direction:** make ingestion completion independent of Redis availability after durable persistence; preserve source recoverability until the durable terminal state is safely recorded; and use stable idempotency identities or a durable ingestion ledger so repeated task execution converges to one logical document. Add failure-injection tests before changing the implementation.

### 11.7 Next evidence required

1. Build a complete AST-based reference inventory for all dependency wrappers, UoW classes, direct commits and session factories.
2. Generate the actual FastAPI route table and resolve each route's database dependency by callable identity.
3. Inspect AI vector-store and ingestion session-factory consumers, including commit/rollback boundaries.
4. Add focused UoW and dependency tests only if those abstractions are confirmed active or retained as supported public interfaces.
5. Decide transaction ownership per high-risk workflow before any runtime refactor.

No application runtime code, schema, migration, or deployment configuration was changed for this supplement.


1. Build a complete AST-based reference inventory for all dependency wrappers, UoW classes, direct commits and session factories.
2. Generate the actual FastAPI route table and resolve each route's database dependency by callable identity.
3. Inspect AI vector-store and ingestion session-factory consumers, including commit/rollback boundaries.
4. Add focused UoW and dependency tests only if those abstractions are confirmed active or retained as supported public interfaces.
5. Decide transaction ownership per high-risk workflow before any runtime refactor.

No application runtime code, schema, migration, or deployment configuration was changed for this supplement.
