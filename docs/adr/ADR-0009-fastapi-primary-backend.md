# ADR-0009: FastAPI as the Primary Backend for Pharmaviyum

- **Status:** Accepted — strategic technology decision
- **Date:** 2026-12-31
- **Scope:** Pharmaviyum ERP, Mortarium AI integration, and incremental capability expansion with coexistence

## Context

Pharmaviyum is evolving into a pharmacy-focused Enterprise Platform spanning retail pharmacies, central warehouse operations, procurement, office administration, inventory, dispensing, finance-related workflows, and external integrations.

The project is modernizing an existing pharmacy environment through reverse engineering and incremental rollout. Selected Pharmaviyum capabilities have been introduced through FastAPI alongside the existing pharmacy IT environment, which may include Skarb and 1C. These systems can continue operating together through controlled integrations. Pharmaviyum's scope expands incrementally; this does not require displacing, decommissioning, or fully replacing Skarb or 1C.

Mortarium AI also uses the Python ecosystem for retrieval, document processing, analytics, workflow orchestration, and controlled tools. It must interact with ERP capabilities through explicit authorization and business contracts.

## Decision

FastAPI is the primary backend framework and long-term API foundation for Pharmaviyum.

The choice fits the platform's requirements:

1. **API-first integration:** typed HTTP APIs and OpenAPI contracts provide a consistent boundary for pharmacy workstations, POS clients, warehouse applications, office interfaces, mobile clients, and external systems.
2. **Python ecosystem alignment:** ERP services can share the language ecosystem with RAG, document processing, analytics, forecasting, LangGraph workflows, and controlled AI tools without making AI a dependency of critical transactions.
3. **Asynchronous I/O:** ASGI and async support are useful for concurrent network I/O and integrations. They do not replace transaction design or prove capacity; workload-specific testing remains required.
4. **Explicit contracts:** Pydantic schemas and OpenAPI support typed request/response boundaries and integration discipline.
5. **Evolutionary architecture:** FastAPI supports Modular Monolith First, with service extraction only when independent scaling, ownership, or deployment needs justify it.
6. **Incremental modernization:** the API boundary supports incremental expansion of Pharmaviyum capabilities while it coexists and integrates with existing systems such as Skarb and 1C under explicit data-ownership rules.
7. **Deployment flexibility:** the application can be packaged for controlled cloud, on-premise, and pharmacy-edge deployment profiles.

This is a context-specific decision. It does not claim FastAPI is universally superior to Django, Java/Spring, or .NET, nor that framework choice alone makes a system enterprise-ready.

## Migration strategy

Pharmaviyum follows an incremental modernization strategy based on coexistence and controlled integration:

1. Reverse-engineer existing workflows, documents, integrations, and data semantics.
2. Define bounded business capabilities and their authoritative data ownership.
3. Implement a capability with explicit contracts, authorization, audit, and transaction boundaries.
4. Validate it through automated tests, reconciliation, and a controlled pilot.
5. Transfer system-of-record ownership only after an approved cutover and rollback plan.
6. Expand rollout across pharmacies, central warehouse, and office workflows.
7. Expand Pharmaviyum into additional capabilities when justified by operational readiness; existing Skarb/1C functions may remain in service.

During coexistence, define the authoritative writer for each entity, operation, or bounded data domain at each integration boundary. This prevents conflicting writes without requiring a network-wide transfer of ownership. Use explicit synchronization contracts, idempotency, reconciliation, observability, and documented recovery procedures.

## ERP and AI boundary

FastAPI exposes deterministic business capabilities to authorized clients and services. Critical operations—sales, payments, dispensing, inventory movements, batch allocation, and document posting—must be enforced by application business rules and database constraints, not by an LLM decision.

Mortarium AI may retrieve authorized context, analyze information, explain patterns, and prepare recommendations or draft actions. Tool execution must pass server-side authentication, authorization, validation, audit, and applicable human-approval gates. AI components must not receive unrestricted database access or bypass ERP invariants.

## Architectural shape

- **Backend:** FastAPI, organized around explicit pharmacy domains and modular boundaries.
- **Persistence:** PostgreSQL as the authoritative store for Pharmaviyum-owned operational data; SQLAlchemy and Alembic where used by the application.
- **Supporting services:** Redis/Valkey and background workers for appropriate asynchronous jobs; event infrastructure only where justified by measured needs.
- **Clients:** React/TypeScript and supported workstation, POS, and mobile clients through versioned API contracts.
- **AI:** Mortarium AI, LangGraph, RAG, MCP, and evaluation components behind controlled application interfaces.
- **Operations:** containerized delivery, CI quality gates, observability, backups, and the approved Pharmacy Edge/Ansible deployment path.

The target does not require immediate microservices. Modular boundaries and data ownership take priority over deployment topology.

## Alternatives considered

- **Django as primary backend:** technically viable, especially where built-in admin and an integrated web application are central. It offers no decisive advantage for the current API-first architecture; adding it beside FastAPI without a bounded need would introduce a second primary framework.
- **Java/Spring or .NET:** mature enterprise options. A move would increase language/platform diversity and weaken direct Python alignment with Mortarium AI. No current requirement justifies that additional transition.
- **Keep existing ERP systems and add an integrated platform:** this is a valid coexistence model. Pharmaviyum can own and evolve selected new capabilities without requiring the existing Skarb/1C environment to be retired.

## Consequences and constraints

### Positive consequences

- One primary backend technology for the ERP API and Python-based AI integration.
- Consistent API contracts across pharmacy, warehouse, and office clients.
- A controlled path to expand Pharmaviyum capabilities while maintaining coexistence with existing ERP systems.
- Ability to retain a modular monolith until evidence supports service extraction.

### Required engineering controls

Enterprise readiness must be demonstrated through implementation and evidence:

- ACID transactions, database constraints, concurrency control, and safe inventory invariants.
- Idempotency for retryable POS, payment, inventory, synchronization, and integration operations.
- Audit trails for consequential business changes.
- Authentication, authorization, tenant/pharmacy scoping, and least-privilege tool access.
- Resilience, backup/restore validation, recovery procedures, and controlled offline/synchronization behavior where required.
- Automated unit, integration, contract, end-to-end, security, and workload-specific performance tests.
- Logs, metrics, traces, alerting, and operational runbooks.
- Data reconciliation and explicit cutover/rollback criteria for every migrated capability.

FastAPI's async capabilities and ecosystem are architectural enablers, not evidence that these controls are complete or that a particular production scale has been achieved.

## Validation and review

Review this decision when requirements materially change—for example, a demonstrated framework limitation, a new deployment constraint, or a justified need for a separate backend technology.

Assess implementation against current code, tests, deployment configuration, and production evidence. An Accepted ADR records strategic direction; it does not certify production readiness.

## References

- [Pharmaviyum architecture vision](../architecture/pharmaviyum-architecture.en.md)
- [Architecture readiness roadmap](../architecture/architecture-readiness-roadmap.en.md)
- [Technology stack](../technology-stack.md)
- [Documentation governance](../DOCUMENTATION_GOVERNANCE.md)
