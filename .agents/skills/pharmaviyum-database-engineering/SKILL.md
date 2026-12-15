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
2. The owning domain module, its callers, schemas, repositories/CRUD helpers, and tests.
3. `src/pharmaviyum/database.py`, `src/pharmaviyum/db/session.py`, and any relevant UoW implementation.
4. The relevant SQLAlchemy models, constraints, indexes, Alembic revision history, and `alembic/env.py`.
5. `pyproject.toml` and `uv.lock` for the pinned SQLAlchemy, asyncpg, Alembic, and driver versions.
6. The worker/task entry point if the operation runs outside an HTTP request.

Trace the actual dependency injection and transaction path. A file's existence or docstring is not proof that the path is used.

## Current persistence map — verified source snapshot

The following observations were verified by read-only inspection of the repository. Re-check them against the current branch before relying on them; this is an architecture snapshot, not a permanent contract.

- `src/pharmaviyum/database.py` creates the canonical async SQLAlchemy engine and `AsyncSessionLocal` factory.
- `src/pharmaviyum/db/session.py` re-exports that engine, factory, and `get_db`.
- `src/pharmaviyum/core/database.py` is a compatibility-export module; `async_session` and `async_session_factory` alias the same `AsyncSessionLocal`. These are not separate engines/factories in the inspected implementation.
- `src/pharmaviyum/database.py:get_db` and `src/pharmaviyum/dependencies.py:get_db` independently implement commit-after-yield and rollback-on-exception using the same canonical factory. Avoid adding another copy; verify which dependency is wired into the affected route.
- `src/pharmaviyum/db/unit_of_work.py:UnitOfWork.__aexit__` commits on normal exit and rolls back on exception. However, the current `uow_scope()` yields the UoW and closes the session in its own `finally` block without invoking the UoW's `__aexit__`; therefore that scope does not execute the UoW's explicit commit/rollback policy.
- `src/pharmaviyum/core/uow.py:UnitOfWork` uses explicit `commit()`; its context manager rolls back on exceptions and closes the session, but does not auto-commit on successful exit.
- Some legacy CRUD/routes perform direct `session.commit()` calls. Their correctness depends on the caller and business-operation boundary; do not remove or add commits mechanically.

These patterns are materially different. Do not describe the repository as having multiple independent session factories unless new evidence establishes that.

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
