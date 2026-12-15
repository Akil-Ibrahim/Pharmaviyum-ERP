---
name: pharmaviyum-database-engineering
description: Design, review, debug, and verify Pharmaviyum persistence changes involving SQLAlchemy async sessions, PostgreSQL, transaction ownership, Unit of Work, Alembic migrations, connection pools, Redis coordination, and Celery database work.
---

# Pharmaviyum Database Engineering

## Mission

Protect durable data integrity, transaction atomicity, tenant and patient isolation, migration safety, and predictable database resource usage. Work with the repository's actual persistence architecture; do not impose a generic repository, Unit-of-Work, or transaction convention without tracing the affected call path.

This skill supplements root `AGENTS.md`, accepted ADRs, the Engineering Handbook, domain contracts, tests, and the Backend Engineering skill. It does not authorize Production access, migrations, deployments, or destructive operations.

## Mandatory inspection

Before changing persistence behavior, inspect:

1. Root `AGENTS.md` and the Backend Engineering skill.
2. [Backend Dependency Map](../../../docs/architecture/BACKEND_DEPENDENCY_MAP.md) and its Russian companion; treat them as targeted inventories, not exhaustive call graphs.
3. The owning domain module, its callers, schemas, repositories/CRUD helpers, and tests.
4. `src/pharmaviyum/database.py`, `src/pharmaviyum/db/session.py`, and any relevant UoW implementation.
5. The relevant SQLAlchemy models, constraints, indexes, Alembic revision history, and `alembic/env.py`.
6. `pyproject.toml` and `uv.lock` for the pinned SQLAlchemy, asyncpg, Alembic, and driver versions.
7. The worker/task entry point if the operation runs outside an HTTP request.

Trace the actual dependency injection and transaction path. A file's existence or docstring is not proof that the path is used.

## Current persistence map — verified source snapshot

The following observations were verified by read-only inspection of the repository. Re-check them against the current branch before relying on them; this is an architecture snapshot, not a permanent contract.

- `src/pharmaviyum/database.py` creates the canonical async SQLAlchemy engine and `AsyncSessionLocal` factory.
- `src/pharmaviyum/db/session.py` re-exports that engine, factory, and `get_db`.
- `src/pharmaviyum/core/database.py` is a compatibility-export module; `async_session` and `async_session_factory` alias the same `AsyncSessionLocal`. These are not separate engines/factories in the inspected implementation.
- `src/pharmaviyum/database.py:get_db` and `src/pharmaviyum/dependencies.py:get_db` independently implement commit-after-yield and rollback-on-exception using the same canonical factory. Avoid adding another copy; verify which dependency is wired into the affected route.
- `src/pharmaviyum/db/unit_of_work.py` and `src/pharmaviyum/core/uow.py` define different UoW contracts. The first commits on normal `__aexit__` and rolls back on exceptional exit; the second requires explicit `commit()` and rolls back only on exceptional exit.
- `uow_scope()` currently closes its session in `finally` without invoking `UnitOfWork.__aexit__()`. Targeted repository code search returned the helper definition but no production call site. Treat this as a dormant/incompletely wired abstraction unless a complete import/call-graph or runtime route proves otherwise; do not present it as an active request transaction defect.
- Targeted code search returned the two UoW class definitions but no production `UnitOfWork(...)` constructors. Search coverage is not exhaustive and cannot rule out dynamic imports, reflection, or external consumers.
- `src/pharmaviyum/shared/core/database.py:get_session` is an alias of the canonical `database.get_db` function. `src/pharmaviyum/core/database.py` and `db/session.py` re-export the canonical engine/session factory and dependency.
- `src/pharmaviyum/dependencies.py:get_db` is a separate dependency function using the same factory; targeted code search did not find imports of it from application modules. Do not assume it is active without checking the exact route dependency.
- `src/pharmaviyum/ai/dependencies.py:get_db_session` is another commit-after-yield wrapper that obtains the factory from `app.state.db_session_factory`. The application lifespan injects the canonical `AsyncSessionLocal`; targeted search returned the definition but no direct call site. Mortarium's `PgVectorStore` and ingestion components receive the canonical factory directly. `PgVectorStore.upsert()` owns a session context and commits internally; read methods open/close their own sessions. `DocumentVersionManager.archive_old_versions()` and `rollback_to_version()` also commit internally. The active API ingestion routes dispatch the Celery `ingest_document` task, which uses the canonical `core.database.async_session_factory` alias and `PgVectorStore`; the task currently does not call the `IngestionOrchestrator` or `DocumentVersionManager`. Repository search found the `IngestionOrchestrator` construction during AI initialization but no call to its `ingest_file()` method. These are separate persistence paths and must be reviewed independently.
- Direct commits exist in API handlers and in `modules/auth/crud.py` helpers (`create_user`, `update_user`, `delete_user`). These are real transaction-boundary choices, but their safety depends on the complete caller workflow. In particular, a low-level helper commit can end a transaction before its route finishes composing work.

Do not describe the repository as having multiple independently created SQLAlchemy engines/session factories. Distinguish the single engine/factory from the multiple dependency wrappers and transaction policies.

## Transaction ownership

For every write path, document:

- Who creates and owns the session.
- Which layer begins and completes the transaction.
- Whether nested helpers may flush but must not commit.
- What happens on exceptions, cancellation, validation failure, and commit failure.
- Whether multiple writes that form one business operation share one transaction.
- What the caller observes if a commit succeeds but a later side effect fails.

Rules:

- Keep one clear transaction owner per business operation.
- Do not commit in low-level CRUD/repository helpers when the caller must compose multiple writes atomically.
- Do not move commits to a service layer or request dependency solely because an upstream skill recommends it; first trace all callers and current contracts.
- Do not mix implicit commit-after-yield dependencies with explicit UoW commits without a documented reason and tests.
- Make rollback and session closure behavior explicit, including cancellation and exceptional exits.
- Treat flush and commit as distinct operations. Use flush when generated values/constraint checks are needed before the owning transaction commits.
- Avoid hidden commits in event handlers, model hooks, and utility functions.
- For pharmacy-critical operations (sale, dispensing, stock movement, receiving, batch allocation, financial posting), keep all mutually dependent durable writes atomic and auditable.

## Durable background-job state

Redis-backed progress, locks, and coordination are not automatically durable business records. The inspected `IngestionProgressTracker` defaults to a 24-hour TTL for job and batch keys. If a background workflow needs recovery after Redis loss/expiry, durable audit history, or reconciliation with PostgreSQL writes, define a PostgreSQL job/operation ledger as the source of truth and treat Redis as a rebuildable projection. Persist state transitions and idempotency keys with explicit tenant scope and uniqueness constraints. Do not make a successful durable write depend on a subsequent Redis status update for correctness.

## Ingestion failure-window test inventory — inspected snapshot

- `tests/unit/test_celery_broker_recovery.py` covers bounded broker retry settings and terminal retry exhaustion behavior. It does not test a successful vector commit followed by a failed Redis completion update.
- `tests/integration/test_ingestion_batch_progress.py` verifies that duplicate child results do not increment Redis parent counters twice. This is batch-progress idempotency, not document/vector-write idempotency.
- `tests/unit/ai/test_pgvector_schema_contract.py` covers read-only schema verification, not `PgVectorStore.upsert()` session lifecycle or transaction failure behavior.
- No inspected test covers the active worker's object-source deletion/retry window, stable document/chunk identity across task retries, or atomic activation of a new document version.

## Mortarium persistence boundaries — inspected snapshot

For changes to Mortarium ingestion job state, outbox dispatch, vector transaction ownership, or source-object cleanup, read [ADR-0009 — Durable, idempotent Mortarium document ingestion](../../../docs/adr/ADR-0009-durable-mortarium-ingestion.md). It is a Proposed target contract, not evidence that the schema or runtime flow has been implemented.

- `src/pharmaviyum/api/v1/ingestion.py` dispatches the Celery `ingest_document` task; it does not call `ai_container.ingestion_orchestrator.ingest_file()`.
- The active worker path in `src/pharmaviyum/ai/mortarium_rag/ingestion/tasks.py` opens the canonical session factory, then passes `lambda: session` into `PgVectorStore`. `PgVectorStore.initialize()` and `upsert()` each enter the returned session as a context manager; `upsert()` commits internally. The same session object is therefore nested through multiple context-manager entries and closed/reset between operations. This is an unusual ownership pattern; do not assume it is unsafe without checking the pinned SQLAlchemy behavior, but prefer passing the real factory and letting the store own each session if tests prove that change safe.
- `DocumentVersionManager.archive_old_versions()` commits its update in a separate session. In `IngestionOrchestrator.ingest_file()`, old versions are archived **before** chunking, embedding, and vector upsert. If that orchestrator path is invoked and a later stage fails, previous versions may already be archived while the replacement has not been stored. Targeted search found the orchestrator is constructed during AI initialization but did not find an application call to `ingest_file()`; treat this as a latent defect in a currently unconfirmed path, not an active production incident.
- The active Celery ingestion task currently performs chunking, embedding, and vector upsert without using the orchestrator's version manager or deduplicator. Do not infer that the active ingestion API gets document versioning/deduplication from those helper classes.
- `src/pharmaviyum/ai/mcp/tools/patient_history.py` opens a session from the canonical factory alias and commits a PHI access audit decision within that session. Pharmacy-operation and prescription-verification MCP tools also open sessions directly from the same canonical factory for reads. These are manual session scopes, not separate engines.
- `tests/integration/test_pgvector_schema_migration.py`, `tests/unit/ai/test_pgvector_schema_contract.py`, and `tests/unit/ai/test_mortarium_rag_core_contracts.py` provide schema/contract coverage. No inspected test established atomicity between version archival and vector upsert or the active Celery worker's retry/idempotency behavior.
- The active Celery ingestion path generates random document/chunk UUIDs, commits vector rows, deletes object-backed source data, and only then writes the Redis `completed` status. If that status update fails, a retry can run after the source has been deleted; if retry occurs before deletion, new UUIDs can bypass the `(document_id, chunk_index)` conflict key. This is a source-level failure-window risk, not a runtime-reproduced defect. See the AI Engineering skill and Backend Dependency Map for required failure-injection coverage.

## Existing transaction-related test coverage — inspected snapshot

The repository already has focused tests; extend these rather than duplicating them:

- `tests/unit/db/test_repository_transaction_boundaries.py` verifies that `AsyncRepository.add()` and `delete()` flush but do not commit the caller's transaction. It does not test either UoW implementation or the request dependencies.
- `tests/integration/test_pos_checkout.py` covers cash checkout, idempotent replay, changed-payload conflict, insufficient-stock rollback, FEFO allocation, card-payment reservation/settlement, failed-payment release, and cancellation/replay. It provides useful workflow-level evidence, but it does not prove every route's transaction behavior.
- `tests/integration/test_inventory_movement_ledger.py` checks movement journal/balance reconciliation.
- `tests/integration/test_outbox_dispatcher.py` checks successful delivery, retry, aggregate ordering, lease fencing, permanent rejection, throttling, and retry-budget dead-lettering.
- `tests/unit/db/test_migration_config.py` checks that staging/Production migration configuration fails closed without `MIGRATION_DATABASE_URL`.
- `tests/integration/conftest.py` creates/drops test schema and overrides the shared `get_session` dependency. Because `shared.core.database.get_session` is an alias of canonical `database.get_db`, imports of that same function object can be overridden through this fixture. A distinct dependency function such as `src.pharmaviyum.dependencies.get_db` would require its own override if used.

**Known coverage gaps from the inspected files:** no focused test was found for UoW success/exception/commit-failure semantics, cancellation cleanup, commit failure in request dependencies, or the low-level auth CRUD helpers' transaction boundaries. These are candidates for focused tests after confirming whether the corresponding abstractions are active. The integration tests were inspected, not executed in this audit.

## Async SQLAlchemy and session lifecycle

- Use the project's pinned SQLAlchemy 2 async APIs and asyncpg driver.
- Never share one `AsyncSession` concurrently across tasks or requests.
- Create a session within the owning request, job, or explicit operation scope; close it deterministically.
- Do not hold a database session/connection while waiting on slow external HTTP calls, LLM inference, user interaction, or long CPU-bound work.
- Avoid implicit lazy-loading patterns that can trigger I/O outside the expected async context; use explicit query loading strategies.
- Use parameterized SQL and ORM expressions; never interpolate untrusted values into SQL.
- Keep pool sizing, overflow, timeout, recycle, and pre-ping settings aligned with the hosted database's connection limits and the number of API/worker processes.
- Measure before changing pool settings. Consider total possible connections across all processes, not only one engine's local pool.
- Preserve redacted, low-cardinality observability. Never log credentials, full connection URLs, patient data, or raw sensitive query parameters.

## PostgreSQL schema and migrations

- Alembic is the schema-change mechanism. `Base.metadata.create_all()` is not a substitute for reviewed migrations in hosted or shared environments.
- Never rewrite an already-applied historical migration to change deployed schema history.
- Review generated migration operations manually; autogenerate does not understand all data migrations, backfills, lock implications, or application compatibility requirements.
- Design expand/contract changes when old and new application versions may overlap.
- Consider existing rows, nullability, defaults, uniqueness, foreign keys, indexes, lock duration, table size, backfill batching, rollback/recovery, and deployment order.
- Keep migration credentials separate from application runtime credentials in staging/Production. Respect `MIGRATION_DATABASE_URL` fail-closed behavior in those environments.
- Do not run migrations against hosted environments or Production without explicit approval for that exact operation.
- Test migrations against representative pre-change schema/data and verify both upgrade and documented recovery strategy. An empty-database-only test is insufficient for non-trivial changes.
- For PostgreSQL-specific behavior, validate against PostgreSQL rather than assuming SQLite equivalence.

## Redis and background jobs

- PostgreSQL remains the durable source of truth for pharmacy business records.
- Redis is a cache/coordination mechanism, not the only record of a sale, dispensing, stock, or financial event.
- Define cache keys, TTL, invalidation, stale-read behavior, and recovery after Redis loss.
- For Celery jobs, define idempotency keys or deduplication strategy, bounded retries, retryable vs permanent failures, timeouts, task acknowledgement behavior, and poison-message handling.
- A retry must not duplicate a business effect. Persist the durable state transition and its audit evidence before treating an external side effect as complete.
- Avoid holding a database transaction open while performing remote side effects. Where consistency spans PostgreSQL and an external system, document the failure/reconciliation path; consider an outbox only when the existing architecture and requirements justify it.

## Query correctness and performance

- Enforce tenant and patient scope in the database query itself, derived from authenticated server-side context.
- Review object-level authorization for both reads and writes; a correctly scoped frontend is not a security boundary.
- Add indexes only for identified access patterns and constraints. Consider selectivity, write overhead, index size, and migration lock behavior.
- Use query plans and representative data for performance claims. Avoid N+1 queries and unbounded result sets.
- Make pagination deterministic with a stable ordering and tie-breaker.
- Use decimal-safe database and application types for monetary values.
- Use database constraints for invariants that must hold under concurrency, not only application-side pre-checks.
- Handle concurrent updates with appropriate conditional updates, constraints, locking, or optimistic concurrency; do not assume a read-then-write sequence is race-free.

## Verification workflow

Use focused TDD for behavior changes:

1. State the invariant and the failure mode.
2. Add a regression test that fails before the fix where practical.
3. Exercise the public route/service/task boundary and the actual transaction owner.
4. Test success, rollback, commit failure, duplicate/retry, concurrency, and authorization paths proportional to risk.
5. Use PostgreSQL-backed integration tests for PostgreSQL semantics, constraints, migrations, and locking behavior.
6. Verify that sessions and connections are returned to the pool after success and failure.
7. Run the repository's relevant lint, type, and test commands; report exact outcomes.

Use synthetic data only. Never use live Production records for tests.

## Completion report

State:

- The exact session/transaction path inspected.
- The transaction owner and behavior on success/failure.
- Schema/migration and compatibility implications.
- Tests and commands actually run, with pass/fail/skipped/not-run status.
- Any unresolved legacy paths or evidence gaps.

Do not claim database safety, migration success, or Production readiness from static inspection alone.
