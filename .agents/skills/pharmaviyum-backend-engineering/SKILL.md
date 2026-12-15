---
name: pharmaviyum-backend-engineering
description: Design, implement, review, debug, and test Pharmaviyum backend changes. Use for Python, FastAPI, Pydantic, SQLAlchemy, PostgreSQL, Alembic, Redis, Celery, API contracts, authentication, authorization, pharmacy business workflows, and backend production readiness.
---

# Pharmaviyum Backend Engineering

## Mission

Deliver correct, secure, observable, maintainable backend changes within Pharmaviyum's existing architecture. Preserve pharmacy-domain invariants, tenant and patient isolation, API compatibility, transactional integrity, and the separation between public Demo and private Production.

This is a project-specific skill. It supplements, but never overrides, the repository-root `AGENTS.md`, accepted ADRs, canonical engineering documentation, executable code, dependency manifests, lockfiles, tests, and CI.

## Mandatory context

Before changing backend code, inspect the relevant parts of:

1. Repository-root `AGENTS.md`.
2. [Engineering Handbook](../../../docs/ENGINEERING_HANDBOOK.md).
3. [Repository Structure](../../../docs/architecture/repository-structure.md).
4. The owning module under `src/pharmaviyum/`, its callers, schemas, persistence adapters, and adjacent tests.
5. Relevant API contracts, ADRs, workflow specifications, migrations, and operational documentation.
6. `pyproject.toml` and `uv.lock` before relying on dependency or runtime behavior.

The authoritative application package is `src/pharmaviyum/`; the FastAPI entry point is `src.pharmaviyum.main:app`. Do not introduce a parallel `app/` or top-level `backend/` package based on generic upstream examples.

## Technology and repository contract

- Python runtime: exact CPython `3.15.0` as declared by the repository manifests.
- Dependency and tooling management: `uv`, `pyproject.toml`, and `uv.lock`.
- API framework: the pinned FastAPI distribution.
- Validation and settings: Pydantic v2 and pydantic-settings.
- Persistence: SQLAlchemy 2 async patterns, PostgreSQL, asyncpg, and Alembic.
- Cache and coordination: Redis.
- Background processing: Celery.
- Frontend contract: FastAPI OpenAPI schema and the generated TypeScript client.
- Preserve the existing modular-monolith and domain-module layout. Do not introduce microservices or new infrastructure without evidence and an accepted architecture decision.

Always inspect installed versions and neighboring implementations. Do not copy version-sensitive snippets from upstream skills without checking compatibility.

## Engineering workflow

Use the project-owned workflow skills as focused companions: `pharmaviyum-codebase-design` before material module/interface changes, `pharmaviyum-tdd` for behavior changes and regressions, `pharmaviyum-diagnosing-bugs` for difficult defects, and `pharmaviyum-code-review` before merge recommendations. Use [Database Engineering](../pharmaviyum-database-engineering/SKILL.md) for transaction ownership, SQLAlchemy session lifecycle, PostgreSQL schema changes, Alembic migrations, connection pools, and database-backed background work. These workflows supplement the backend-specific invariants below; they do not replace this skill or root `AGENTS.md`.


### 1. Trace the complete change

Identify the domain owner and trace the affected behavior across:

- API router and dependency wiring.
- Authentication and authorization context.
- Request/response schemas and OpenAPI contract.
- Domain/application logic.
- Persistence queries and transaction boundaries.
- Events, background jobs, cache, and external integrations where applicable.
- Frontend-generated client/types when the API contract changes.
- Unit, integration, contract, and end-to-end tests.
- Relevant runbooks and documentation.

Prefer a deep module with a small, explicit interface. Keep HTTP concerns out of domain logic where the existing architecture supports that separation. Avoid pass-through abstractions and speculative generalization.

### 2. Preserve domain and data invariants

Treat these as mandatory review concerns, not optional enhancements:

- Derive pharmacy/tenant scope from authenticated server-side membership. Never trust a caller-supplied tenant identifier as authorization.
- Enforce object-level authorization in reads and writes, not only in route visibility or frontend controls.
- Preserve patient scope where patient-related data or workflows are involved.
- PostgreSQL remains the durable source of truth for business transactions. Redis must not become the sole record of a sale, dispensing event, stock movement, or financial operation.
- Keep inventory, receiving, procurement, POS, dispensing, FEFO, batches, expiry, reservations, and transfers auditable and transactionally consistent.
- Use decimal-safe monetary representations and server-authoritative calculations. Never introduce floating-point money arithmetic.
- Make retryable operations idempotent where duplicate execution could create duplicate business effects.
- Preserve audit attribution and an explicit failure/reconciliation path for partial or asynchronous operations.
- Validate all externally supplied data at the application boundary.

Before changing authentication, authorization, tenant isolation, migrations, dispensing, inventory, batch/expiry, or stock movements, inspect adjacent code and tests and explain the data-integrity and security implications.

### 3. Database and transaction discipline

**Known architecture caution:** `src/pharmaviyum/database.py` owns the canonical async engine and `AsyncSessionLocal`; `db.session`, `core.database`, and `shared.core.database` provide compatibility exports, with `shared.core.database.get_session` aliasing the canonical `get_db` function. Separate dependency wrappers also exist in `src/pharmaviyum/dependencies.py` and `src/pharmaviyum/ai/dependencies.py`; targeted code search found their definitions but did not establish active application call sites for every wrapper. Two UoW implementations have different contracts, but targeted search returned their definitions—not production constructors—and `uow_scope()` has no production call site in that search. Direct commits are present in routes and auth CRUD helpers. Do not turn these static findings into a claim of an active runtime defect. Trace exact dependency identity, caller composition, and commit boundary before changing code. See the [Backend Dependency Map](../../../docs/architecture/BACKEND_DEPENDENCY_MAP.md) and the dedicated [Database Engineering skill](../pharmaviyum-database-engineering/SKILL.md). Treat consolidation as a separate architecture task with compatibility tests and an explicit migration plan.

- Inspect existing SQLAlchemy models, repositories, query conventions, session lifecycle, and transaction ownership before changing persistence.
- Keep transaction boundaries explicit and aligned with the owning business operation.
- Do not add commits to low-level helpers or session dependencies without proving that this matches the existing unit-of-work design.
- Design migrations for existing data, deployment ordering, lock duration, compatibility, and recovery. Never rewrite historical migrations.
- Add or adjust indexes only with a query/access-pattern rationale; use query plans or measurements for performance claims.
- Treat Redis as a cache/coordination layer with explicit TTL, invalidation, failure, and recovery behavior.
- For Celery tasks, define idempotency, retry limits, timeout behavior, serialization contracts, and poison-message handling where relevant.

Do not assume a migration is safe merely because it applies to an empty test database.

### 4. API and security discipline

- Keep request and response schemas explicit and compatible with the actual generated API client.
- Do not expose ORM objects or internal fields accidentally.
- Preserve stable error contracts and avoid leaking stack traces, secrets, or sensitive records.
- Bound request sizes, pagination, timeouts, concurrency, retries, and external calls.
- Use parameterized SQL and safe ORM expressions.
- Keep secrets in approved environment/secret-management systems; never print or commit them.
- Review dependency and input-validation risks when adding integrations or parsing uploaded content.
- Do not weaken authorization or validation to make a test pass.

### 5. Test-first and verification

Use a focused red-green-refactor loop for behavior changes:

1. State the behavior and invariant being protected.
2. Identify the public seam and the smallest meaningful test.
3. Add a failing regression test before implementation when practical.
4. Implement the smallest change that satisfies the test.
5. Add negative, boundary, authorization, and failure-path coverage proportional to risk.
6. Refactor only after behavior is protected.
7. Run the relevant repository checks and report exact outcomes.

Prefer tests through public interfaces. Avoid tests coupled to private implementation details, tautological assertions, unrealistic mocks, or broad snapshots that do not protect behavior.

Run the repository's configured checks as appropriate:

```bash
uv run --locked ruff check src/ tests/
uv run --locked black --check src/ tests/
uv run --locked isort --check-only --diff --profile black src/ tests/
uv run --locked mypy --explicit-package-bases src/pharmaviyum/
uv run --locked pytest
```

Use focused tests first. Run the full suite when practical. Do not claim a check passed unless it was actually run and its result observed. Do not bypass CI or weaken quality gates.

## Production and deployment boundaries

- FastAPI Cloud is the public Demo target only.
- Production releases target pharmacy servers through reviewed Ansible procedures and approved private artifacts.
- Never trigger deployments, modify cloud settings, access live Production data, or run destructive database operations without explicit approval for that exact action.
- Use synthetic data in local and Demo environments.
- Do not infer Production readiness from a passing local test, a green CI badge, or a successful Demo deployment.

## Documentation and completion report

Update the canonical documentation and its Russian companion when one exists. Do not create duplicate explanations or document planned behavior as implemented.

Report:

- What changed and why.
- The owning modules and contracts affected.
- Tests and commands actually run, with pass/fail/not-run status.
- Migration, security, compatibility, and operational risks.
- Any unresolved questions or evidence gaps.

## Upstream skill compatibility

Upstream backend skills are references, not project specifications. In particular, generic examples that assume `app/`, a different Python version, synchronous database access, a different package manager, a different deployment platform, or a different transaction model must be adapted or rejected.

The repository's root instructions, accepted ADRs, actual source, manifests, tests, and CI take precedence over every third-party recommendation.
