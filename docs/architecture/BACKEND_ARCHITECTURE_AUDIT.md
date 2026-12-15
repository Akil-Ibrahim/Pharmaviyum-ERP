# Backend Architecture Audit

**Status:** Evidence-based assessment; remediation not yet approved  
**Scope:** Public repository backend package and its test/configuration boundaries  
**Revision reviewed:** `docs/simplify-documentation-index-2026-12-15`  
**Review date:** 2026-12-15  
**Canonical language:** English  
**Companion:** [Russian version](./BACKEND_ARCHITECTURE_AUDIT.ru.md)

> This audit describes observable repository facts and separates them from architectural recommendations. It is not a production-readiness certification, security assessment, or approval to move/delete files.

## 1. Executive summary

The repository is a Python modular-monolith application with a FastAPI entry point at `src.pharmaviyum.main:app`, SQLAlchemy persistence, a React frontend maintained separately, and a growing set of domain, AI, infrastructure, and integration packages.

The current codebase already contains useful architectural mechanisms:

- application repository protocols under `application/ports/`;
- domain-oriented packages such as `modules/auth/`;
- explicit tenant-resolution helpers;
- AI/RAG ports and boundary tests;
- a single database engine/session factory implementation in `database.py`, with compatibility exports in other locations.

The main architectural concern is not a lack of folders. It is inconsistent enforcement of boundaries: some application paths use ports and services, while some API handlers access SQLAlchemy directly; multiple settings contexts and compatibility modules coexist; authentication routes are aggregated from more than one implementation; and generic persistence abstractions have different contracts.

**Recommended direction:** evolve the existing modular monolith incrementally. Do not introduce microservices, move all code into a newly invented folder hierarchy, or perform bulk file moves before dependency and runtime call-site verification.

## 2. Scope and evidence standard

### Reviewed

- Recursive Git tree for the review branch: 1,492 paths; 355 Python files under `src/pharmaviyum/`.
- Backend entry point, API router aggregation, patient API/service/repository, application repository ports, database and compatibility modules, settings modules, authentication route modules, and selected architecture tests.
- Root `pyproject.toml` test configuration.
- Existing repository-structure guide and documentation governance policy.

### Evidence labels

| Label | Meaning |
|---|---|
| **Confirmed** | Directly visible in a reviewed source/configuration file or repository tree. |
| **Observed** | Found by repository search or a selected call-site inspection; a complete static analysis may still be needed. |
| **Recommendation** | Proposed target behavior, not a statement about current implementation. |
| **Unknown** | Not established by the reviewed evidence; requires further inspection or execution. |

This audit does not claim that the full test suite, type checker, linter, runtime smoke tests, or dependency graph tooling were executed. No CI or deployment status is inferred.

## 3. Current backend shape

The package currently has these top-level responsibilities and areas (not every leaf directory is shown):

```text
src/pharmaviyum/
├── ai/
├── api/
├── application/
├── archiving/
├── cache/
├── core/
├── cqrs/
├── db/
├── events/
├── health/
├── i18n/
├── metrics/
├── middleware/
├── models/
├── modules/
├── observability/
├── queue/
├── repositories/
├── schemas/
├── services/
├── shared/
├── storage/
├── sync/
├── tasks/
├── tests/
├── utils/
├── workers/
├── config.py
├── database.py
├── dependencies.py
├── main.py
└── redis_client.py
```

The package also contains root-level Python modules not shown above. Treat this as a responsibility map, not a complete file inventory.

### Entry point and composition

**Confirmed:** `main.py` creates the FastAPI application, configures middleware and exception handlers, initializes shared dependencies in lifespan, includes the health router, serves the frontend static assets, and imports `api_v1_router` from `api/v1/__init__.py`.

**Confirmed:** `api/v1/__init__.py` aggregates multiple route modules, including both `api/v1/auth.py` and `modules/auth/routes/login.py`.

**Confirmed:** `api/v1/router.py` defines a separate `api_router` and `system_router` with a different set of routes. It is not the aggregator imported by `main.py`. Before treating it as dead code, search every import, test, tooling reference, and runtime entry point.

**Recommendation:** establish one explicitly named API composition root. Keep endpoint modules focused on transport and dependency wiring; move business workflows into application use cases. Remove an alternate router only after proving it has no supported consumer.

## 4. Findings

### 4.1 Application ports are not yet independent of persistence models

**Confirmed:** `application/ports/repositories.py` defines generic `Repository` and `PatientRepositoryPort` protocols.

**Confirmed:** the same port module imports `Patient` from `models.patients`. Its contract returns ORM `Patient` objects, and its methods expose persistence-oriented operations such as relation loading.

**Confirmed:** `PatientService` accepts `PatientRepositoryPort`, but also imports ORM models, Pydantic request schemas, cache service, metrics, logger, and the in-process event bus.

**Assessment:** dependency inversion exists at the repository constructor boundary, but the application contract is still coupled to persistence and transport representations. It is therefore a partial boundary, not a fully isolated domain/application model.

**Recommendation:**
1. Keep the existing port as a migration seam; do not replace it wholesale.
2. Define use-case inputs/outputs and domain-facing types for workflows where persistence independence adds value.
3. Move ORM-to-domain mapping into persistence adapters where a true domain model is introduced.
4. Avoid introducing duplicate DTOs for simple read-only CRUD paths without a concrete need.
5. Keep API/Pydantic schemas at the transport boundary; do not make them the default domain model.

### 4.2 API handlers mix transport, authorization, persistence and audit work

**Confirmed:** `api/v1/endpoints/patients.py` uses `PatientService` for several operations, but also receives `AsyncSession` and issues direct queries against pharmacy and membership models. Its AI-profile handler writes `PHIAccessAudit` records and commits the session directly.

**Assessment:** the endpoint is responsible for more than HTTP translation. The patient AI-profile path combines request parsing, tenant membership checks, patient lookup, audit decisions, transaction control, and application-service invocation.

This is a high-risk boundary because tenant isolation and sensitive-data access decisions must remain consistent across all entry points.

**Recommendation:**
- Introduce an application use case for patient AI-profile access, including tenant authorization and audit decision orchestration.
- Keep the HTTP handler responsible for request/response mapping and HTTP status translation.
- Preserve fail-closed authorization, explicit pharmacy scope, audit semantics, and transaction atomicity.
- Add negative tests for cross-pharmacy access, missing membership, inactive membership, superuser restrictions, missing patient, and audit persistence.
- Do not move PHI audit writes into a best-effort in-process event bus.

### 4.3 Authentication route ownership is ambiguous

**Confirmed:** the API aggregator includes the legacy `api/v1/auth.py` router and the modular `modules/auth/routes/login.py` router. The former declares a `/api/v1/auth` prefix; the latter declares `/auth` and is included with an additional `/api/v1` prefix.

The route modules implement different endpoint sets and use different configuration, security, and session imports.

**Assessment:** this is coexistence of multiple authentication route surfaces, not proof that every route is duplicated or that one implementation is safe to delete.

**Recommendation:**
1. Build a route inventory from the actual FastAPI OpenAPI/application route table.
2. Map each route to frontend callers, tests, OAuth metadata, external clients, and operational runbooks.
3. Select one canonical implementation per authentication capability (login, refresh, logout, recovery, registration, bootstrap).
4. Document compatibility routes and deprecation windows.
5. Migrate callers and tests before removing legacy handlers.
6. Preserve password-hash compatibility, token validation, refresh-token revocation, rate limits, session lifecycle, and production secret validation.

Authentication changes require a dedicated security review and regression suite. This audit does not authorize changing login behavior.

### 4.4 Application settings have multiple contexts

**Confirmed:** `src/pharmaviyum/config.py`, `src/pharmaviyum/core/config.py`, and `src/pharmaviyum/shared/core/config.py` each define an application-level `Settings` class and global instance. `src/pharmaviyum/ai/config.py` defines AI/provider-specific settings classes, including provider, Redis and pgvector settings. The `shared.core` package initializer eagerly imports and re-exports `shared.core.config.settings`; imports of `shared.core` submodules therefore instantiate that settings object even though the inspected consumers do not directly read its fields.

**Confirmed:** `main.py` imports `settings` from `ai.config`; `database.py` imports `settings` from `config.py`; the modular authentication route imports `core.config.settings`.

**Assessment:** these are separate settings contexts with different defaults, field names and validation behavior. AI-specific provider settings are a legitimate subsystem concern; duplication of application-wide concerns (environment, database, Redis, security and application identity) requires explicit ownership.

**Recommendation:**
- Establish one canonical application settings object and one documented import path.
- Retain typed AI/provider settings for AI-only configuration.
- Define whether AI settings compose or reference canonical application settings for shared infrastructure values.
- Provide an explicit compatibility mapping for legacy environment variable names.
- Add tests proving effective settings for development, CI, Demo and approved Production profiles.
- Do not rename environment variables or change defaults until deployment manifests, secrets, CI and runtime consumers are inventoried.

### 4.5 Database ownership is clearer than its import paths

**Confirmed:** `database.py` creates the SQLAlchemy async engine, session factory, declarative base and `get_db` dependency.

**Confirmed:** `core/database.py` re-exports objects from `database.py`; `db/session.py` also re-exports session-related objects; `shared/core/database.py` is used by selected modular-auth imports as a compatibility path.

**Assessment:** there is one evident implementation owner, but multiple import paths obscure that ownership and make future moves risky.

**Recommendation:**
- Treat `database.py` as the current canonical implementation until a reviewed ADR changes it.
- Inventory all imports from the compatibility modules.
- Migrate imports in small batches and keep compatibility re-exports only for a documented transition period.
- Add an architecture test that prevents new production imports from deprecated paths.
- Do not move engine creation into a generic `core/` or `shared/` directory without a clear composition-root rationale.

### 4.6 Repository abstractions have different contracts

**Confirmed:** `core/repository.py` defines `BaseRepository` with methods such as `get_by_id`, `get_all`, `count`, `create`, `update`, `delete`, and `exists`. The patient repository inherits from it.

**Confirmed:** `db/repository.py` defines `AsyncRepository` with a different vocabulary and contract (`get`, `list`, `add`, `delete`) and explicitly leaves transaction ownership to the caller.

**Observed:** repository search surfaced the `db.AsyncRepository` in a transaction-boundary test; this is not a complete proof that no other consumer exists.

**Recommendation:** select a single persistence adapter convention based on real use cases, transaction semantics, and query needs. Avoid a universal generic repository that hides domain-specific query behavior. Keep domain-specific repositories where they express meaningful query contracts.

### 4.7 Unit of Work implementations need usage and semantics review

**Confirmed:** `core/uow.py` and `db/unit_of_work.py` both define a `UnitOfWork` class, with different constructor and lifecycle semantics.

**Observed:** targeted repository search did not establish a production application call site for either implementation.

**Recommendation:** search all imports and dynamic references, inspect tests and scripts, then decide whether one implementation is needed. If retained, define one transaction contract: who creates the session, who commits, who rolls back, who closes, and whether nested transactions are supported. Do not retain two classes with the same name and different behavior without a documented compatibility reason.

### 4.8 Test discovery has an ambiguous secondary location

**Confirmed:** `pyproject.toml` configures `testpaths = ["tests"]`.

**Confirmed:** the repository also contains `src/pharmaviyum/tests/conftest.py`, while architecture tests are present under root `tests/`.

**Assessment:** the nested package test directory is not part of the configured default test path. It may be legacy, helper-only, or intentionally invoked separately; current evidence does not establish which.

**Recommendation:**
- Keep test suites under root `tests/` unless package-local tests have a deliberate, documented purpose.
- Inventory nested test files and references before moving or deleting them.
- Remove stale fixtures only after checking imports, CI commands and local workflows.
- Keep synthetic test data and avoid a hard-coded developer-specific database dependency in reusable fixtures.
- Define clear scopes: unit, integration, API, architecture, security, contract and E2E.

### 4.9 Architecture enforcement is incomplete

**Confirmed:** `tests/architecture/test_ai_rag_boundaries.py` checks selected AI/RAG import boundaries. `tests/unit/test_architecture_boundaries.py` checks the PatientService repository-port annotation, ERP adapter location and tenant context behavior.

**Assessment:** these are useful targeted tests, but they do not yet enforce the complete dependency policy across all backend modules.

**Recommendation:** introduce a small set of deterministic AST/import-graph checks for:
- forbidden inward/outward imports;
- domain-to-domain dependencies;
- API-to-persistence access policy;
- deprecated compatibility import paths;
- circular imports;
- module ownership and allowed public interfaces.

Start with rules that can be proven from the current code. Avoid a broad denylist that blocks legitimate framework composition or causes large unrelated refactors.

### 4.10 Repository structure guide contains a stale path

**Confirmed:** the repository tree for the reviewed branch does not contain `scripts/start.sh`, while `docs/architecture/repository-structure.md` and its Russian companion describe it as the container startup and migration entrypoint.

**Recommendation:** correct the documentation from the actual Dockerfile/Compose/Ansible startup contract, after tracing the current container command and every deployment caller. Do not create a placeholder script merely to satisfy a stale document.

## 5. Target architecture principles

The target is an evolvable modular monolith, not a prescribed directory-count exercise.

### Dependency direction

```text
Inbound adapters
  HTTP / CLI / workers / scheduled jobs
          |
          v
Application use cases
  orchestration / authorization workflow / transaction boundary
          |
          v
Domain model and domain policies
  invariants / value objects / domain services
          ^
          |
Outbound ports
  persistence / cache / messaging / external services
          ^
          |
Infrastructure adapters
  SQLAlchemy / Redis / providers / filesystem / telemetry
```

The diagram expresses dependency policy, not a claim that all current modules already follow it. Framework composition belongs at the application composition root.

### Module ownership

Prefer vertical ownership by business capability when a module has meaningful domain rules, data ownership, workflows, and tests. A module may use the following internal structure where justified:

```text
modules/<capability>/
├── api/              # transport adapters, if module-owned
├── application/      # use cases and ports
├── domain/           # business rules and invariants
├── infrastructure/   # persistence and external adapters
└── tests/            # optional focused tests, if tooling supports it
```

Do not create empty layers. Small CRUD capabilities may remain simpler. Shared code must have an explicit owner and must not become a dumping ground.

### Suggested capability candidates

These are domain-discovery candidates, not a mandate to create directories immediately:

- identity and access;
- pharmacy / tenant administration;
- patient records;
- drug catalog;
- inventory and stock movements;
- procurement and suppliers;
- prescriptions and dispensing;
- POS and sales;
- notifications;
- pharmacy synchronization / Edge;
- Mortarium AI.

The final boundaries must be derived from existing workflows, models, migrations, APIs, ownership and invariants. In particular, prescription, dispensing, inventory and POS boundaries must preserve atomicity, traceability and audit requirements.

## 6. Placement rules for new code

| Concern | Preferred owner | Rule |
|---|---|---|
| HTTP routing and serialization | `api/` or module `api/` | No multi-step business workflow or ad-hoc transaction policy in route handlers. |
| Use cases | `application/` or module `application/` | Coordinate domain behavior and ports; do not depend on FastAPI request objects. |
| Business invariants | module `domain/` | Avoid SQLAlchemy, Redis, HTTP and provider SDK dependencies. |
| Persistence implementation | `infrastructure/persistence/` or module adapter | Own SQLAlchemy queries and ORM mapping. |
| External integrations | `infrastructure/integrations/` | Hide provider SDKs behind stable ports where replacement/testing matters. |
| Cross-cutting runtime | explicit infrastructure/composition modules | Logging, telemetry, cache and messaging need lifecycle ownership. |
| Configuration | canonical app settings + subsystem settings | No duplicate global settings objects for the same concern. |
| Migrations | root `alembic/` | Preserve migration history and verify forward/backward behavior. |
| Tests | root `tests/` by scope/domain | Keep fixtures deterministic and environment-safe. |

## 7. Migration plan

No file moves or behavior changes are approved by this audit.

| Phase | Work | Exit criteria |
|---|---|---|
| 0. Baseline | Record branch/commit, test commands, current CI, OpenAPI routes and runtime entry points | Reproducible baseline and known gaps |
| 1. Dependency inventory | Build import graph and call-site inventory for settings, repositories, UoW, routers and compatibility modules | Every candidate has a usage classification |
| 2. Security-sensitive workflows | Map authentication, tenant scope and PHI audit paths | Route-to-caller matrix and negative test plan accepted |
| 3. Architecture decisions | Record module boundaries, settings ownership, persistence and transaction conventions in ADRs | ADRs reviewed; no undocumented breaking decision |
| 4. Enforcement | Add narrow architecture tests and CI checks | Tests detect deliberate boundary violations and pass on baseline |
| 5. Incremental migrations | Migrate one boundary at a time, retaining compatibility where required | Regression tests pass; deprecated imports decrease |
| 6. Documentation alignment | Update repository guide, bilingual indexes and module docs | Links valid; docs match implementation |
| 7. Reassessment | Re-run dependency, tests, security and route audits | Evidence-based closure or explicit remaining risks |

## 8. Risk register

| Risk | Impact | Required control |
|---|---|---|
| Authentication route consolidation breaks clients | Login/refresh/recovery outage | Route inventory, compatibility window, contract tests |
| Tenant checks move or are duplicated incorrectly | Cross-pharmacy data exposure | Fail-closed authorization tests and PHI audit verification |
| Transaction ownership changes | Partial writes or lost audit records | Explicit transaction contract and failure-path tests |
| Settings consolidation changes environment behavior | Deployment startup failure or insecure defaults | Env-var inventory and profile-based validation tests |
| ORM/domain separation is rushed | Large, high-risk rewrite | Migrate per use case; no big-bang domain model conversion |
| Compatibility modules removed prematurely | Runtime/import failures | Call-site inventory and CI enforcement before removal |
| Test fixtures are moved/deleted blindly | Loss of regression coverage | Test collection inventory and exact CI command verification |

## 9. Acceptance criteria

A backend architecture change is acceptable only when:

1. The owning module and allowed public interface are documented.
2. Dependency direction is explicit and enforced for the changed boundary.
3. Tenant, authorization, privacy, audit, and transaction invariants are preserved.
4. Tests include failure and negative authorization paths where relevant.
5. Migrations are additive and reviewed; historical revisions are not rewritten.
6. Runtime, worker, CLI, container and deployment entry points are updated together.
7. No undocumented compatibility route or import path is removed.
8. English and Russian documentation and navigation are updated in the same change.
9. Exact commands, commit SHA, passed/failed/skipped checks and residual risks are reported.
10. No claim of Production readiness is made without environment-specific evidence.

## 10. Open questions requiring the next audit pass

- What are the complete import graphs and runtime consumers of `core/config.py`, `db/session.py`, `shared/core/database.py`, both repository classes and both Unit of Work classes?
- Which authentication endpoints are called by the current frontend and external integrations?
- Does the deployed application route table expose overlapping or legacy authentication paths?
- Which domain modules own the current SQLAlchemy models and Alembic tables?
- Which endpoints outside the patient API issue direct ORM queries or commits?
- What are the exact test collection results for root and nested test directories?
- Which Docker/Compose/Ansible command is the actual startup contract for each supported environment?

These questions must be answered from source, tests, workflow configuration and controlled runtime evidence—not inferred from folder names.

## 11. Related canonical documents

- [Backend Dependency Map](./BACKEND_DEPENDENCY_MAP.md)
- [Repository structure](./repository-structure.md)
- [Documentation Governance](../DOCUMENTATION_GOVERNANCE.md)
- [Engineering Handbook](../ENGINEERING_HANDBOOK.md)
- [ADR index](../adr/README.md)
- [System architecture vision](./pharmaviyum-architecture.en.md)
- [P0.2 prescription-dispensing domain contract](./P0_2_PRESCRIPTION_DISPENSING_DOMAIN_CONTRACT.md)

---

**Audit disposition:** baseline findings recorded; implementation refactoring remains pending dependency inventory, ADR review and explicit acceptance.

## 12. Executable architecture-check baseline

The repository already contains focused architecture and authentication regression tests. Their existence is useful, but test placement and CI selection determine whether they actually protect the application on every change.

| Check | Current location | What it verifies | CI visibility in the inspected workflow |
|---|---|---|---|
| Patient service port dependency | `tests/unit/test_architecture_boundaries.py` | Constructor annotation points to `PatientRepositoryPort` | Included by `pytest tests/unit/ -m unit` |
| ERP adapter ownership | Same file | `ERPAdapter` is declared under application ports | Included by unit job |
| Tenant context behavior | Same file | Missing tenant fails closed; nested context restores its parent | Included by unit job |
| Active authentication OpenAPI contract | `tests/unit/test_active_auth_routes.py` | Password recovery/reset routes exist and accidental doubled API prefix is absent | Included by unit job |
| Password-reset replay/failure handling | Same file | Reused token rejection, claim-before-update, and claim release after DB failures | Included by unit job |
| AI/RAG source boundaries | `tests/architecture/test_ai_rag_boundaries.py` | Orchestrator avoids selected concrete infrastructure and CRM imports | **Not selected** by the inspected CI commands |

### 12.1 Enforcement gap

The inspected `.github/workflows/ci.yml` runs `pytest tests/unit/ -m unit` and `pytest tests/integration/ -m integration`, plus selected RAG evaluation tests. It does not contain a command targeting `tests/architecture/`. Therefore, the AI/RAG boundary tests exist in the repository but are not demonstrably enforced by this workflow. This is a CI-selection finding, not evidence that those tests fail.

### 12.2 Recommended correction

Add a dedicated CI step that runs the architecture suite explicitly, for example:

```bash
uv run pytest tests/architecture/ -v
```

Before enabling it as a required gate, verify that the directory is self-contained, deterministic and compatible with the CI environment. Keep the existing unit and integration commands unchanged. A passing run should be recorded with the exact commit SHA; this audit has inspected workflow configuration and test source, but has not executed the test suite.

### 12.3 Coverage limitations

The current inspected tests do not establish:

- a complete runtime import graph or absence of import cycles;
- a full route-to-frontend-caller contract for authentication;
- which of the three settings objects is effective for each deployed subsystem;
- equivalence of database/session compatibility facades;
- transaction ownership for inventory, dispensing and POS workflows;
- complete tenant-isolation and PHI audit coverage across all endpoints.

These remain evidence-gathering tasks. Do not treat the presence of a small number of architecture tests as proof of whole-system architectural conformance.
