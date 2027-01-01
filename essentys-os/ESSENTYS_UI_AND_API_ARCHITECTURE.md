# ESSENTYS UI and Management API Architecture

- **Status:** proposed architecture decision; implementation not claimed.
- **Scope:** ESSENTYS operator-facing management UI and API.
- **Repository:** Pharmaviyum-ERP monorepository.
- **Related:** [Management Layer Architecture](MANAGEMENT_LAYER_ARCHITECTURE.md), [ESSENTYS Architecture](ARCHITECTURE.md).

## 1. Decision

Build ESSENTYS as a separately navigable product experience within the existing Pharmaviyum repository and application platform. Reuse the repository's established React, TypeScript, Vite, TanStack and shadcn/ui frontend foundations, and extend the existing FastAPI application with a bounded ESSENTYS API module.

Do not introduce Django, a second FastAPI application, a second database, a second ORM/migration system, or a new automation engine for the initial delivery.

The Full Stack FastAPI Template fork is a reference implementation and source of patterns, not a codebase to copy wholesale into this repository.

## 2. Verified repository observations

The current repository contains:

- FastAPI application entry point at `src/pharmaviyum/main.py`.
- API versioning and router aggregation under `src/pharmaviyum/api/v1/`.
- SQLAlchemy models and existing Alembic migration infrastructure.
- Pharmacy and user domain models, including `Pharmacy`, `User` and `PharmacyMembership`.
- The existing `PharmacyEdgeNode` registry in `src/pharmaviyum/models/sync.py`, with pharmacy scope, unique node identity, display name, credential hash, active/revocation state and `last_seen_at`.
- Edge enrollment and revocation endpoints under `/api/v1/sync/edge-nodes`; these are currently superuser-protected. The Edge event ingress updates `last_seen_at` after authenticating the node credential.
- Authentication dependencies under `src/pharmaviyum/modules/auth/`, including `CurrentUser`, `CurrentSuperuser` and pharmacy membership authorization helpers.
- An audit log model at `src/pharmaviyum/models/audit_log.py`.
- A React 19 / TypeScript / Vite frontend under `frontend/shadcn-admin/`, with TanStack Router, TanStack Query, shadcn-style UI components, tables, charts and browser tests.

The existing `PharmacyEdgeNode` is a real node-registration model and must be evaluated/reused for Pharmacy Edge inventory. Do not create a duplicate generic node table before checking whether ESSENTYS needs capabilities that this model does not represent. Its current meaning is specifically a registered Pharmacy Edge installation; it must not automatically be treated as a complete inventory of every Debian server, workstation or arbitrary infrastructure host.

The current Alembic environment imports `src.pharmaviyum.models` and uses the canonical `Base.metadata`. Keep new ORM models registered through this existing metadata path and follow the existing migration workflow.
- Authentication dependencies under `src/pharmaviyum/modules/auth/`, including `CurrentUser`, `CurrentSuperuser` and pharmacy membership authorization helpers.
- An audit log model at `src/pharmaviyum/models/audit_log.py`.
- A React 19 / TypeScript / Vite frontend under `frontend/shadcn-admin/`, with TanStack Router, TanStack Query, shadcn-style UI components, tables, charts and browser tests.

The frontend package currently includes a Clerk dependency. This is not evidence that Clerk is configured or approved as the ESSENTYS identity provider. Do not enable a second identity provider by copying template defaults.

The backend currently exposes overlapping authentication route families:
- `/api/v1/auth/token` and `/api/v1/auth/me` use `src/pharmaviyum/core/oauth2.py` and `API_SECRET_KEY`; the shared `CurrentUser` dependency also validates access tokens with this decoder.
- The modular auth router is included under `/api/v1` and exposes `/api/v1/auth/login/access-token`, refresh and logout routes. Its token helpers in `src/pharmaviyum/core/security.py` use `SECRET_KEY` and `ALGORITHM`.

These are distinct token-generation paths and may not be interoperable when their signing configuration differs. Before implementing the ESSENTYS login/session adapter, verify the configured secrets and algorithms in each environment, add a compatibility test proving which issuer is accepted by `CurrentUser`, and nominate one canonical login/refresh flow. For the initial ESSENTYS read-only API, reuse the existing `CurrentUser`/`CurrentSuperuser` dependencies and issue no new token format. Do not silently change existing ERP authentication as part of ESSENTYS work.

The repository also contains a separate `frontend/package.json`; frontend build ownership and deployment packaging must be confirmed before adding a new ESSENTYS application entry point. Avoid creating a third frontend toolchain.

## 3. Frontend decision

Use the existing `frontend/shadcn-admin/` application as the initial UI foundation, subject to confirming its current build/deployment role.

- React + TypeScript + Vite.
- TanStack Router for route composition.
- TanStack Query for server state, cache invalidation and operation polling.
- Existing shadcn/ui components and Tailwind styling.
- Lucide icons and existing chart/table libraries where appropriate.
- Generated API client from the FastAPI OpenAPI contract; do not hand-maintain duplicate request/response types.

ESSENTYS should have a distinct product shell/navigation and route namespace. Share generic design-system components where useful, but keep ESSENTYS-specific screens, permissions and data access bounded from pharmacy business workflows.

The UI must not contain Ansible credentials, SSH keys, Vault passwords, registry credentials or database secrets.

## 4. Backend decision

Add an ESSENTYS router/module to the existing FastAPI application, following the repository's current API versioning and dependency patterns. Proposed namespace: `/api/v1/essentys`.

Keep responsibilities separated:

- **API/router:** HTTP contract, authentication dependencies, input validation and response models.
- **Application services:** authorization-aware use cases and orchestration contracts.
- **Repositories:** persistence and scoped queries.
- **Schemas:** Pydantic request/response models.
- **Integration adapters:** future protected-runner and VERIDARIUM API clients.

Do not let route handlers invoke SSH, execute shell commands, accept arbitrary playbook paths or construct arbitrary Ansible inventory.

## 5. Identity, tenant scope and authorization

Reuse the existing canonical user identity and authentication dependencies rather than introducing a second users table or a second login system.

Important distinction: pharmacy membership is not automatically equivalent to permission to administer infrastructure. A pharmacy user who can access ERP business data must not thereby gain permission to enroll nodes, inspect infrastructure credentials or deploy software.

Before any write-capable ESSENTYS operation is implemented:

1. Define explicit ESSENTYS capabilities and role-to-capability mapping.
2. Define site/node scope and verify it server-side on every request.
3. Separate read-only inventory permissions from deployment, approval and cancellation permissions.
4. Require stronger authentication and explicit approval for production-impacting actions.
5. Add negative tests for cross-site access, privilege escalation and unapproved deployment.

Do not use a global superuser flag as the only production deployment authorization policy. Preserve the existing pharmacy membership model for pharmacy tenant boundaries, but introduce only the minimum additional infrastructure authorization model justified by the reviewed requirements.

## 6. Data and audit

Reuse the existing PostgreSQL, SQLAlchemy and Alembic foundations. Do not add SQLModel alongside SQLAlchemy.

Before creating ESSENTYS tables, inspect current metadata registration, model ownership and migration conventions. Proposed entities such as managed sites, nodes, deployment requests, operations and operation events must be added only where an existing canonical model does not already represent the required concept.

The existing audit log is a candidate integration point, but its schema and retention/integrity guarantees must be checked before treating it as sufficient for infrastructure change evidence. Deployment audit records should capture actor, authorized scope, approval/change reference, immutable release and playbook revisions, execution identity, timestamps and final outcome. Secrets must never be recorded.

## 7. Initial API scope

The first delivery is read-only and has no infrastructure side effects:

- `GET /api/v1/essentys/sites` returns the caller-authorized `Pharmacy` records as ESSENTYS pharmacy sites; do not create a separate Site entity at this stage.
- `GET /api/v1/essentys/sites/{pharmacy_id}/nodes` reads `PharmacyEdgeNode` records scoped to the requested pharmacy.

The response contract must identify the source and node kind. `last_seen_at` means the last accepted Edge event; it is not proof of current OS health, server reachability or ERP readiness. Use `unknown` when there is no observation and `stale` when an agreed freshness threshold is exceeded. Do not infer `healthy` from registration or credential-active state alone.

Do not replace or duplicate the existing Edge enrollment/revocation endpoints. Exposing those actions in ESSENTYS UI requires a separate permission contract; they are currently protected by global `CurrentSuperuser`. Pharmacy membership alone must not grant infrastructure administration rights.

Until ESSENTYS capabilities are implemented, restrict the first infrastructure inventory view to explicitly designated administrators. Do not silently treat `PharmacyMembership` or `is_superuser` as the final ESSENTYS RBAC model. Design capability-based authorization and site scope before broadening operator access.

Do not include operations or deployment status in the read-only API until an authoritative data source exists.

The first write-capable contract, deployment requests, is a later phase and must not be exposed until authorization, immutable request semantics, idempotency, audit, protected runner and lab acceptance criteria are implemented.

## 8. Delivery sequence and exit criteria

1. **UI shell and read-only API:** route-level access checks, scoped query tests, stale/unknown status behavior, no side effects.
2. **Inventory lifecycle:** explicit node enrollment trust model, identity and revocation, site-scoped authorization tests.
3. **Deployment request and audit:** immutable release reference, idempotency, approval contract and audit verification.
4. **Protected Ansible execution:** isolated runner, least-privilege credentials, allowlisted playbooks/inventory, log redaction, readiness and recovery evidence.
5. **VERIDARIUM integration:** versioned API contract, non-production target restriction, independent verdict and evidence references.
6. **Production controls:** staged rollout, explicit human approval, rollback/recovery drills and operational sign-off.

Each phase requires focused backend, API authorization, frontend and integration tests. No production execution is part of this architecture decision.

## 9. Explicit non-goals

- No Django or second backend framework.
- No wholesale import of the Full Stack FastAPI Template.
- No duplicate identity provider or duplicate user model.
- No SQLModel beside the existing SQLAlchemy stack.
- No direct SSH or arbitrary shell execution from the web/API process.
- No browser-held infrastructure secrets.
- No deployment action in the initial read-only milestone.
- No claim that the ESSENTYS UI, inventory API, runner bridge or VERIDARIUM service integration is already implemented.
