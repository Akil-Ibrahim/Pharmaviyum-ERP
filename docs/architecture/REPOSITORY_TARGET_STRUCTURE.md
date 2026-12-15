# Repository Target Structure

**Status:** proposed target; no application paths have been moved.  
**Reviewed branch:** `docs/simplify-documentation-index-2026-12-15`  
**Companion:** [Русская версия](./REPOSITORY_TARGET_STRUCTURE.ru.md)  
**Current inventory:** [Repository structure](./repository-structure.md) · [Backend dependency map](./BACKEND_DEPENDENCY_MAP.md)

## 1. Architecture decision

Adopt a **modular monolith organized by business capability** for the backend. Retain one React frontend application. Keep local development, FastAPI Cloud Demo, Pharmacy Edge Production, and monitoring as distinct deployment topologies.

This is an evolutionary target, not a mass-move instruction. The reviewed tree contains 355 Python files under `src/pharmaviyum/`, 351 frontend files, 132 test files, 42 root scripts, 206 documentation files, and root-level tool/deployment entry points. Moving these wholesale before import and reference analysis would create avoidable risk.

Do not create generic dumping grounds such as `common/`, `helpers/`, `misc/`, or `utils2/`. A directory must express a stable technical responsibility or business capability. Do not create empty scaffolding.

## 2. Repository-level target tree

Keep standard tool and hosting entry points at the root; many tools expect these exact paths.

```text
Pharmaviyum-ERP/
├── .agents/                 # Agent-specific skills/instructions
├── .devcontainer/           # Reproducible development environment
├── .github/                 # CI, security automation, workflows
├── .husky/                  # Git hooks
├── .pi/                     # Pi config, only while supported
├── .qwen/                   # Qwen config, only while supported
├── alembic/                 # Immutable database migration history
│   └── versions/
├── ansible/                 # Pharmacy Edge provisioning and operations
│   ├── inventory/
│   ├── playbooks/
│   ├── roles/
│   └── tests/
├── artifacts/               # Small intentional versioned fixtures only
├── assets/                  # Product/documentation static assets
├── deploy/                  # Deployment-specific assets
├── docker/                  # Container assets, monitoring, DB init
├── docs/                    # Canonical product and engineering docs
│   ├── adr/ architecture/ development/ deployment/
│   ├── devops/ guides/ operations/ security/ workflows/
├── frontend/
│   └── shadcn-admin/         # Single React/TypeScript/Vite application
├── nginx/                   # Keep separate while independently supported
├── scripts/                 # Thin developer and operational entry points
├── src/
│   └── pharmaviyum/          # Single Python application package
├── tests/                   # Unit, integration, API, architecture, E2E
├── .env.example
├── .env.prod.example
├── AGENTS.md
├── Dockerfile
├── Makefile
├── README.md / README.ru.md
├── alembic.ini
├── docker-compose*.yml
├── pyproject.toml
├── pytest.ini
└── uv.lock
```

The tree is an ownership map, not a requirement to create every folder. Keep `ansible/`, `docker/`, `deploy/`, `alembic/`, `docs/`, `frontend/`, `src/`, and `tests/` separate: they have different lifecycle, security, build, and release responsibilities.

## 3. Backend target: modular monolith

### 3.1 Target package layout

```text
src/pharmaviyum/
├── main.py                       # ASGI composition root
├── bootstrap/                    # Startup wiring only
│   ├── app.py
│   ├── lifespan.py
│   └── container.py
├── modules/                      # Business capabilities / bounded contexts
│   ├── identity/                 # Credentials, authentication, sessions
│   ├── tenancy/                  # Pharmacy membership, tenant scope, RBAC
│   ├── patients/                 # Patient records and PHI workflows
│   ├── catalog/                  # Medicine/device reference data
│   ├── inventory/                # Stock, batches, FEFO, movement ledger
│   ├── procurement/              # Suppliers, orders, receiving
│   ├── dispensing/               # Prescription validation and dispensing
│   ├── sales/                    # POS, payments, returns
│   ├── audit/                    # Audit contracts and queries
│   ├── synchronization/          # Central/Edge inbox, outbox, replication
│   └── reporting/                # Read models and reporting
├── platform/                     # Technical capabilities, no pharmacy policy
│   ├── config/ database/ cache/ messaging/
│   ├── storage/ security/ observability/
│   ├── health/ integrations/
├── ai/                           # Mortarium AI bounded subsystem
│   ├── api/ application/ domain/ infrastructure/ evaluation/
├── shared/                       # Minimal dependency-light primitives
│   ├── kernel/                   # IDs, clocks, result/error primitives
│   └── contracts/                # Cross-module event/API contracts
└── __init__.py
```

This is a **target**, not the current layout. Do not move the existing `api/`, `models/`, `schemas/`, `services/`, `repositories/`, `db/`, `core/`, `config.py`, or `database.py` in one operation.

### 3.2 Internal module contract

A capability should introduce only the layers it needs:

```text
modules/<capability>/
├── api/              # FastAPI routers, transport DTOs, dependencies
├── application/      # Use cases, orchestration, ports, transaction boundary
├── domain/           # Entities, value objects, invariants, policies
└── infrastructure/   # ORM mappings, persistence and provider adapters
```

- `domain` must not import FastAPI, SQLAlchemy, Redis, provider SDKs, or another module's infrastructure.
- `application` owns use-case orchestration and ports; it depends on its domain and stable shared contracts.
- `infrastructure` implements ports and owns persistence/provider details.
- `api` is a transport adapter: validate, invoke a use case, map result/errors to HTTP.
- Omit layers that have no justified content; never create empty folders.
- Cross-module collaboration uses explicit application contracts or published events, not another module's ORM models or internal repositories.
- Dependency direction is inward: API/infrastructure → application → domain. Circular imports are prohibited.

### 3.3 Business ownership

| Capability | Owns | Does not own |
|---|---|---|
| Identity | Credentials, auth lifecycle, sessions | Pharmacy stock or clinical policy |
| Tenancy | Pharmacy membership, tenant resolution, RBAC | Password hashing implementation |
| Patients | Patient records, PHI access workflow | Generic login/session mechanics |
| Catalog | Reference identity and provenance | Pharmacy on-hand stock |
| Inventory | Stock ledger, batches, reservations, FEFO | POS payment settlement |
| Procurement | Suppliers, purchase orders, receiving | Dispensing authorization |
| Dispensing | Prescription validation and dispense record | Generic inventory persistence internals |
| Sales | Checkout, payments, returns, sale lifecycle | Reference catalog ownership |
| Audit | Audit contracts, integrity, query access | Owning every business decision |
| Synchronization | Inbox/outbox, idempotency, replication | Reimplementing domain invariants |
| Mortarium AI | Retrieval, agent orchestration, providers, evaluation | Authoritative ERP writes without approved application commands |

Validate these boundaries against actual models, migrations, APIs and workflows before moving code.

## 4. Frontend target

Keep the manifest and lockfile with the single app:

```text
frontend/shadcn-admin/
├── public/
├── src/
│   ├── app/             # Shell, providers, route composition
│   ├── routes/          # Route-level composition
│   ├── features/        # Inventory, POS, patients, catalog UI
│   ├── entities/        # Reusable domain-facing UI representations
│   ├── shared/
│   │   ├── api/         # Generated API client and transport
│   │   ├── components/  # Design system and primitives
│   │   ├── hooks/ lib/ types/
│   └── styles/
├── tests/
├── package.json
├── bun.lock
└── vite.config.ts
```

Inspect the exact current frontend tree before adopting this taxonomy. Preserve shadcn-admin conventions; do not rewrite the UI as part of folder cleanup. Document the API schema source and regeneration command for generated clients.

## 5. Test target

```text
tests/
├── unit/
│   ├── modules/<capability>/
│   └── platform/
├── integration/
│   ├── modules/<capability>/
│   ├── database/
│   └── messaging/
├── api/<capability>/
├── architecture/       # Import rules and layering constraints
├── security/           # Auth, tenant isolation, PHI, authorization
├── e2e/                # Cross-system user workflows
├── load/
├── factories/
└── conftest.py
```

Do not move tests until pytest node IDs, CI selectors, markers, fixtures, coverage paths and tooling have been inventoried. Path moves can break CI without breaking imports.

## 6. Root file policy

Keep root-level files when they are standard tool configuration (`pyproject.toml`, `uv.lock`, `pytest.ini`, `alembic.ini`), developer entry points (`README*`, `AGENTS.md`, `Makefile`), hosting/build entry points (`Dockerfile`, `docker-compose*.yml`) or repository-wide policy (`LICENSE`, `.gitignore`, editor/linter config). Do not move them into a generic `config/` folder.

## 7. Script taxonomy

There are 42 root scripts in the reviewed tree. First inventory every caller, environment, side effect and lifecycle. Only then introduce categories, and only where multiple maintained scripts justify them:

- `scripts/dev/` — local development;
- `scripts/db/` — migration, backup, restore, seed;
- `scripts/catalog/` — reference catalog import/maintenance;
- `scripts/ai/` — RAG evaluation/index maintenance;
- `scripts/quality/` — CI/pre-commit checks;
- `scripts/ops/` — operational utilities.

Scripts remain thin entry points; reusable Python logic belongs in tested packages. Destructive operations require explicit confirmation and safe defaults.

## 8. Migration plan and gates

### Phase 0 — inventory; no path changes
1. Record base commit and working-tree state.
2. Generate complete AST import graph and classify dynamic imports.
3. Inventory references to scripts, configs, Docker/Compose assets, workflows and docs.
4. Export FastAPI route table and OpenAPI snapshot.
5. Map ORM models and Alembic revisions to business capabilities.
6. Record pytest node IDs, CI commands, coverage settings and frontend build paths.

**Gate:** each candidate path has an owner, consumer list, risk level and verification command.

### Phase 1 — enforce boundaries without moving files
1. Add architecture tests for dependency directions.
2. Define ownership rules for new modules/files.
3. Prevent new cross-module imports of ORM models and infrastructure.
4. Approve ADRs for canonical application settings and session dependency.
5. Baseline auth and critical pharmacy route/API contracts.

**Gate:** checks pass on the current layout with explicit, tracked exceptions.

### Phase 2 — migrate one vertical slice
Choose one bounded, low-risk capability (prefer a read-only catalog query before inventory, dispensing, POS or PHI workflows). Migrate one use case/adapter at a time; preserve public API behavior; avoid schema changes; add unit/integration/API/architecture tests; update all references and packaging in the same PR; retain compatibility shims during a deprecation window.

**Gate:** relevant CI passes; route/OpenAPI snapshots are unchanged unless explicitly approved; any data migration has a separate plan.

### Phase 3 — consolidate platform packages
Migrate settings, database/session, cache, messaging, observability and provider clients only after consumer maps are complete. Business rules do not belong in `platform/`.

### Phase 4 — remove compatibility code
Delete old modules only after static and dynamic references are zero, CI proves the new path, Docker/FastAPI Cloud/Ansible paths are verified, deprecation notes are addressed, and rollback is documented.

## 9. Prohibited shortcuts

- Mass rename of `src/pharmaviyum` packages.
- Global import-path search/replace without AST-aware validation.
- Renaming database tables or Alembic revisions during directory cleanup.
- Simultaneous auth, tenant authorization, PHI, dispensing and POS refactors.
- Moving deployment assets before auditing all hosting/Ansible references.
- Deleting code as “unused” based only on GitHub code-search absence.
- Creating generic `common`, `helpers`, `misc` or `utils2` packages.

## 10. Acceptance criteria

Ready for implementation only when: current paths have owners/dispositions; import and dynamic-import inventories are reproducible; API/OpenAPI and frontend route contracts are baselined; models/tables/migrations map to capabilities; CI/Docker/FastAPI Cloud/Compose/Ansible path references are covered; architecture tests enforce boundaries; and each migration is small, reversible and independently testable.

**Disposition:** target documented. No source, frontend, tests, migrations, deployment or root configuration paths were moved or deleted.
