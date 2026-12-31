# Architecture Documentation

[English](README.md) · [Русский](README.ru.md)

This section is the entry point for system architecture, domain boundaries, repository organization and durable technical decisions. Use the ADR index for decisions; use the workflow specifications for business behavior; use implementation audits for evidence about the current codebase.

## Start here

1. [Architecture vision](./pharmaviyum-architecture.en.md) — system responsibilities and architectural direction.
2. [System context](./system-context.md) — actors, external dependencies and trust boundaries.
3. [Repository structure guide](./repository-structure.md) — directory ownership and placement rules.
4. [ADR index](../adr/README.md) — decision records and their lifecycle.

## System and domain architecture

- [Architecture vision](./pharmaviyum-architecture.en.md) — component responsibilities, data ownership and Central/Edge direction.
- [System context](./system-context.md) — system actors, external dependencies and context boundaries.
- [Pharmacy synchronization event contract](./PHARMACY_SYNC_EVENT_CONTRACT_V1.md) — event envelope and synchronization semantics.
- [P0.2 prescription-dispensing domain contract](./P0_2_PRESCRIPTION_DISPENSING_DOMAIN_CONTRACT.md) — proposed patient, prescription and sale linkage.
- [Developer Workspace information architecture](./DEVELOPER_WORKSPACE_INFORMATION_ARCHITECTURE.md) — intended developer navigation and internal tooling boundaries.

## Implementation audits and operational evidence

- [Backend Settings configuration audit](./BACKEND_SETTINGS_CONFIGURATION_AUDIT.md) — three settings roots, actual runtime consumers, environment parsing differences and safe consolidation sequence.
- [Backend Settings consumer and contract map](./BACKEND_SETTINGS_CONSUMER_CONTRACT_MAP.md) — runtime consumer map and verified secret, Redis, JWT and database DSN contract conflicts.
- [POS catalog and checkout audit](./PHARMACY_POS_CATALOG_AUDIT.md) — source-level POS, stock allocation and capability findings.
- [Pharmacy workflow traceability](../workflows/PHARMACY_WORKFLOW_TRACEABILITY.md) — business process to model/API/UI/test mapping.
- [Engineering requirements traceability](../devops/ENGINEERING_REQUIREMENTS_TRACEABILITY.md) — requirement-to-implementation and verification evidence.
- [Production/Demo infrastructure baseline](../deployment/PRODUCTION_DEMO_INFRASTRUCTURE_BASELINE.md) — environment boundaries and deployment assumptions.

## Architecture decision records

- [ADR-0009: FastAPI as the primary backend](../adr/ADR-0009-fastapi-primary-backend.md) — strategic backend choice, AI integration boundary, and incremental capability expansion with existing ERP coexistence.

Use [the ADR index](../adr/README.md) as the canonical list. ADRs record context, decision, consequences and status; an accepted decision does not by itself prove implementation or Production readiness.

## Documentation rules

- Keep one canonical contract for each architectural concern.
- Record durable decisions in ADRs; do not bury them in implementation guides.
- Separate current behavior, proposed design and future target state.
- State data ownership, tenant scope, authorization boundary and failure semantics explicitly.
- Link audits to the commit and date reviewed; do not present a historical snapshot as current without revalidation.
- Update the owning architecture document when a code change alters a system boundary or invariant.

## Related sections

- [AI engineering](../ai/README.md) — Mortarium, LLM, RAG and tool execution.
- [Pharmacy workflows](../workflows/README.md) — business process specifications.
- [DevOps and Production Engineering](../devops/README.md) — delivery, reliability and Pharmacy Edge.
