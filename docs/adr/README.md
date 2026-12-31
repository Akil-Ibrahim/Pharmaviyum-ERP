# Architecture Decision Records

[English](README.md) · [Русский](README.ru.md)

ADRs capture decisions that affect system boundaries, data ownership, security, operations or long-term implementation.

## Decision index

| ID | Decision | Status | Implementation note |
|---|---|---|---|
| [ADR-0001](./ADR-0001-websocket-gateway.md) · [RU](./ADR-0001-websocket-gateway.ru.md) | Keep WebSocket inside FastAPI initially | Accepted | Current handlers are development templates; production auth and controls are incomplete |
| [ADR-0002](./ADR-0002-offline-first-central-edge.md) · [RU](./ADR-0002-offline-first-central-edge.ru.md) | Central + Pharmacy Edge target topology | Proposed | Synchronization and Ansible foundations do not prove fleet readiness |
| [ADR-0003](./ADR-0003-patient-scoped-ai-state.md) · [RU](./ADR-0003-patient-scoped-ai-state.ru.md) | Bind Mortarium state to patient context | Accepted; staged release gate pending | Code merged by PR #287; staged E2E evidence and production activation are not confirmed |
| [ADR-0004](./ADR-0004-offline-ragas-evaluation.md) · [RU](./ADR-0004-offline-ragas-evaluation.ru.md) | Isolate Ragas in offline evaluation | Accepted | eval group in pyproject.toml; not a production request-path dependency |
| [ADR-0005](./ADR-0005-tenant-scoped-pricing-and-pharmacy-rbac.md) · [RU](./ADR-0005-tenant-scoped-pricing-and-pharmacy-rbac.ru.md) | Tenant-scoped pricing and pharmacy RBAC | Proposed | Requires currency policy, additive migration and pharmacy-scoped role administration |
| [ADR-0006](./ADR-0006-inventory-movement-ledger.md) · [RU](./ADR-0006-inventory-movement-ledger.ru.md) | Append-only inventory movement ledger | Accepted; implementation in progress | Shared movement service and core POS/admin paths exist; PR #377 CI passed PostgreSQL immutability, rollback and reconciliation tests; production-schema, wider transaction failure-injection, lifecycle and Edge-consumer gates remain |
| [ADR-0007](./ADR-0007-central-inbox-consumer.md) · [RU](./ADR-0007-central-inbox-consumer.ru.md) | Ordered, idempotent Central Inbox domain consumer | Proposed | Inbox is receipt-only; stock baseline/events and source-aware sale projection block activation |
| [ADR-0008](./ADR-0008-international-medicine-and-device-reference-catalog.md) · [RU](./ADR-0008-international-medicine-and-device-reference-catalog.ru.md) | Official international medicine and medical-device reference catalog | Accepted | Scope approved; source validation, adapters, migrations, tests and rollout pending |
| [ADR-0009](./ADR-0009-fastapi-primary-backend.md) · [RU](./ADR-0009-fastapi-primary-backend.ru.md) | FastAPI as the primary backend and incremental capability expansion with coexistence | Accepted | Strategic decision; enterprise readiness and migration gates require implementation evidence |

## Status vocabulary

- **Proposed:** not yet an accepted operational contract; implementation and/or validation may be incomplete.
- **Accepted:** direction approved; implementation may still be partial.
- **Implemented:** code, tests and operational controls satisfy the decision; link evidence.
- **Superseded:** replaced by a later ADR; retain for history.

An Accepted ADR does not prove production readiness.

## ADR authoring standard

Include status/date, context, constraints, decision, alternatives, consequences, security/data implications, migration plan, validation evidence and references. Do not silently rewrite a historical decision. Create a new ADR that supersedes it when architecture changes.
