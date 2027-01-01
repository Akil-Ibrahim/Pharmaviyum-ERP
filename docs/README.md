# Documentation

[English](README.md) · [Русский](README.ru.md)

This is the entry point to Pharmaviyum ERP engineering documentation. Use this index to find the canonical guide for a topic; use the language switch above to open the corresponding Russian index. English is the canonical language for engineering and operational contracts. Translation availability is stated explicitly where a Russian counterpart is not maintained.

For documentation ownership, evidence labels, environment boundaries and translation rules, see [Documentation Governance](./DOCUMENTATION_GOVERNANCE.md).

## Choose a reading path

Use the route that matches your task. The topic sections below remain the full catalogue and point to the canonical documents.

| If you need to… | Recommended reading order |
|---|---|
| Join the project | [Repository overview](../README.md) → [Environment setup](./guides/ENVIRONMENT_SETUP.md) → [Development and testing](./guides/DEVELOPMENT_AND_TESTING.md) → [Testing guide](./guides/TESTING.md) |
| Understand the pharmacy domain | [Product ecosystem](./PRODUCT_ECOSYSTEM_OVERVIEW.md) → [Pharmacy workflow](./workflows/pharmacy-workflow.en.md) → [Workflow traceability](./workflows/PHARMACY_WORKFLOW_TRACEABILITY.md) |
| Understand system architecture | [System context](./architecture/system-context.md) → [Architecture vision](./architecture/pharmaviyum-architecture.en.md) → [ADR index](./adr/README.md) → [Architecture readiness roadmap](./architecture/architecture-readiness-roadmap.en.md) |
| Change backend or frontend | [Engineering Handbook](./ENGINEERING_HANDBOOK.md) → [Technology stack](./technology-stack.md) → [Frontend engineering standards](./development/FRONTEND_ENGINEERING_STANDARDS.md) → [Testing guide](./guides/TESTING.md) |
| Work on Mortarium AI | [Mortarium AI documentation](./ai/README.md) → [System design](./ai/AI_LLM_SYSTEM_DESIGN.md) → [Patient session isolation](./ai/patient-session-isolation.md) → [RAG evaluation](./ai/ragas-pharmaceutical-evaluation.md) |
| Deploy or operate the system | [Production/Demo boundary](./deployment/PRODUCTION_DEMO_INFRASTRUCTURE_BASELINE.md) → choose [Demo](./deployment/FASTAPI_CLOUD.md) or [Production](./devops/PHARMACY_EDGE_ANSIBLE_ROLLOUT.md) → [Production operations](./operations/PRODUCTION_OPERATIONS_RUNBOOK.md) |

## How to read status and evidence

- **Code and configuration** describe what exists at the inspected revision. Use tests and exact-commit CI results to determine what has been verified.
- **ADRs** record architectural decisions and their status; an Accepted ADR does not prove that its full design is implemented or production-ready.
- **Audits, roadmaps and readiness reports** are revision- or date-sensitive. Treat their findings as historical until revalidated against the current branch and runtime.
- **Demo and Production are separate trust and deployment boundaries.** FastAPI Cloud instructions in this repository are Demo-only; Production procedures use the approved Pharmacy Edge/Ansible path.
- When a document conflicts with code, approved environment configuration or verified evidence, follow the [documentation governance policy](./DOCUMENTATION_GOVERNANCE.md), record the discrepancy and correct the document. Do not silently guess.

## Product and pharmacy workflows

- [Pharmacy workflows index](./workflows/README.md) — entry point for pharmacy process specifications and implementation evidence.
- [Pharmacy workflow specification](./workflows/pharmacy-workflow.en.md) — pharmacy operating model, POS, dispensing, inventory, procurement, audit and offline boundaries.
- [Workflow implementation traceability](./workflows/PHARMACY_WORKFLOW_TRACEABILITY.md) — maps business workflows to models, APIs, UI routes, tests and verified implementation status.
- [POS catalog and checkout audit](./architecture/PHARMACY_POS_CATALOG_AUDIT.md) — current POS architecture, stock allocation and known capability gaps.
- [Business value and KPI specification](./workflows/PHARMACY_BUSINESS_VALUE_AND_KPIS.md) — business outcomes, KPI definitions, measurement rules and evidence boundaries.
- [P0.2 prescription-dispensing domain contract](./architecture/P0_2_PRESCRIPTION_DISPENSING_DOMAIN_CONTRACT.md) — proposed patient, prescription and sale linkage with transaction and acceptance requirements.

## Architecture and technical decisions

- [Architecture documentation index](./architecture/README.md) — system architecture, domain boundaries and decision records.
- [Architecture vision](./architecture/pharmaviyum-architecture.en.md) — component responsibilities, trust boundaries, data ownership and Central/Edge direction.
- [ESSENTYS architecture](../essentys-os/ARCHITECTURE.md) — Debian-based pharmacy workstation platform and its system lifecycle.
- [System context](./architecture/system-context.md) — system actors, external dependencies and context boundaries.
- [Repository target structure](./architecture/REPOSITORY_TARGET_STRUCTURE.md) — proposed modular-monolith package tree, ownership boundaries and safe migration gates.
- [Backend Architecture Audit](./architecture/BACKEND_ARCHITECTURE_AUDIT.md) — evidence-based backend findings, dependency boundaries, risks and staged remediation.
- [Backend Dependency Map](./architecture/BACKEND_DEPENDENCY_MAP.md) — targeted inventory of imports, settings, persistence, transactions and API boundaries.
- [Backend File Ownership Map](./architecture/BACKEND_FILE_OWNERSHIP_MAP.md) — current backend areas, observed responsibilities, proposed owners and safe file-migration gates.
- [Pharmacy sync event contract](./architecture/PHARMACY_SYNC_EVENT_CONTRACT_V1.md) — event envelope and synchronization contract.
- [ADR index](./adr/README.md) — accepted, proposed and superseded architecture decisions.
- [ADR-0009: FastAPI primary backend](./adr/ADR-0009-fastapi-primary-backend.md) — rationale for the backend choice and incremental capability expansion with coexistence and integration with existing ERP systems.
- [Developer Workspace information architecture](./architecture/DEVELOPER_WORKSPACE_INFORMATION_ARCHITECTURE.md) — intended developer navigation and internal tooling boundaries.

## Mortarium AI, LLM and RAG

- [Mortarium AI documentation entry point](./ai/README.md) — task-oriented navigation for architecture, request flow, RAG, MCP, patient isolation and evaluation.
- [Mortarium AI system design](./ai/AI_LLM_SYSTEM_DESIGN.md) — lifecycle, Agent Harness, LangGraph, RAG, MCP, safety, evaluation and observability.
- [Mortarium AI architecture and glossary](./ai/MORTARIUM_AI_ARCHITECTURE.md) — terminology and relationships across the AI stack.
- [AI architecture](./ai_architecture.md) — current implementation-oriented architecture notes.
- [LangGraph RAG architecture](./ai/langgraph-rag-architecture.md) — graph nodes, state, retrieval, bounded execution and persistence.
- [RAG architecture audit](./rag_architecture_audit.md) — dated findings, gaps and remediation priorities.
- [Pharmacy operations tools](./ai/mortarium-pharmacy-operations.md) — available tools and operational safety boundaries.
- [Patient-scoped session isolation](./ai/patient-session-isolation.md) — session, memory and checkpoint isolation requirements.
- [Pharmaceutical RAG evaluation](./ai/ragas-pharmaceutical-evaluation.md) — offline evaluation approach and pharmacy-specific metrics.
- [Hallucination detection and red-team](./ai/hallucination-detection-and-red-team.md) — groundedness, adversarial testing and safe abstention.
- [Chunking pipeline](./ai/chunking-pipeline.md) — current document chunking implementation and target architecture.
- [LLM engineering standards](./llm_engineering_standards.md) — context management, token budgets, routing, caching, memory and MCP.
- [QwenCloud demo](./ai/QWENCLOUD_DEMO.md) — demo provider configuration and quota safeguards.

## Engineering and contribution

- [Engineering Handbook](./ENGINEERING_HANDBOOK.md) — change lifecycle, invariants, verification, security and release discipline.
- [Documentation Governance](./DOCUMENTATION_GOVERNANCE.md) — canonical ownership, evidence and translation rules.
- [Technology stack and glossary](./technology-stack.md) — technology roles, versions and dependency policy.
- [Internal AI engineering guidelines](./internal/PHARMAVIYUM_AI_GUIDELINES.md) — repository-specific coding-agent rules and security invariants.
- [Development and testing handbook](./guides/DEVELOPMENT_AND_TESTING.md) — contributor workflow and quality checks.
- [Testing guide](./guides/TESTING.md) — test layout, markers and CI gates.
- [Frontend engineering standards](./development/FRONTEND_ENGINEERING_STANDARDS.md) — frontend quality, accessibility and maintainability.
- [Frontend maturity model](./development/FRONTEND_ENGINEERING_MATURITY_MODEL.md) — frontend capability and maturity criteria.
- [Frontend implementation audit](./development/FRONTEND_IMPLEMENTATION_AUDIT.md) — evidence-based frontend findings.
- [Frontend route readiness audit](./development/FRONTEND_ROUTE_READINESS_AUDIT.md) — route-level readiness findings.
- [Frontend UI/UX audit follow-up](./development/FRONTEND_UI_UX_AUDIT_FOLLOWUP.md) — current shell, Dashboard, POS, accessibility and responsive source findings.
- [Frontend API error contract](./development/FRONTEND_API_ERROR_CONTRACT.md) — frontend-facing API error behavior.
- [Frontend Agent Skills](./development/FRONTEND_AGENT_SKILLS.md) and [project skill integration](./development/FRONTEND_PROJECT_SKILL_INTEGRATION.md) — agent-assisted frontend workflow.
- [Library Skills and FastAPI agent tooling](./development/library-skills.md) — reusable skills and development tooling.
- [Codespaces guide](./guides/CODESPACES_GUIDE.ru.md) — Russian-language guide.

## Deployment and operations

- [Production and Demo infrastructure baseline](./deployment/PRODUCTION_DEMO_INFRASTRUCTURE_BASELINE.md) — hosting boundaries, data services and environment isolation.
- [FastAPI Cloud Demo deployment](./deployment/FASTAPI_CLOUD.md) — Demo deployment and runtime constraints.
- [Production operations runbook](./operations/PRODUCTION_OPERATIONS_RUNBOOK.md) — health checks, operational verification and recovery.
- [Production engineering](./operations/PRODUCTION_ENGINEERING.md) — production engineering practices.
- [Incident runbook](./operations/INCIDENT_RUNBOOK.md) — incident triage and response.
- [Release runbook](./operations/RELEASE_RUNBOOK.md) — controlled release and rollback.
- [Pharmacy Edge offline capability matrix](./devops/PHARMACY_OFFLINE_CAPABILITY_MATRIX.md) — supported, constrained, online-only and blocked workflows.
- [Pharmacy Edge outbox dispatcher](./devops/PHARMACY_EDGE_OUTBOX_DISPATCHER.md) — event delivery and retry behavior.
- [Pharmacy Edge Ansible rollout](./devops/PHARMACY_EDGE_ANSIBLE_ROLLOUT.md) and [Ansible guide](./devops/ANSIBLE_PHARMACY_EDGE_GUIDE.md) — provisioning and controlled rollout.
- [Ansible hardware profile contract](./devops/ANSIBLE_HARDWARE_PROFILE_CONTRACT.md) and [production hardware sizing](./devops/PRODUCTION_HARDWARE_SIZING.md) — hardware profiles and sizing assumptions.
- [Engineering requirements traceability](./devops/ENGINEERING_REQUIREMENTS_TRACEABILITY.md) — requirement-to-ADR, implementation, test and runtime evidence.
- [Engineering roadmap](./devops/ENGINEERING_ROADMAP.md) — workstreams, milestones and exit criteria.
- [DevOps index](./devops/README.md) — reliability, capacity, observability and recovery work.
- [OpenTelemetry](./observability/opentelemetry.md) — tracing configuration and privacy boundaries.
- [WebSocket protocol](./websocket-protocol.md) — protocol contract and current scaffold limitations.

## Quality engineering: VERIDARIUM

VERIDARIUM is a separate Quality Engineering and Agentic Testing product in the Pharmaviyum ecosystem.

- [VERIDARIUM product and engineering guide](./quality/VERIDARIUM.md).
- [Run API and Evidence architecture](./quality/VERIDARIUM_RUN_API_ARCHITECTURE.md).
- [Execution acceptance matrix](./quality/VERIDARIUM_EXECUTION_ACCEPTANCE_MATRIX.md).
- [Backend implementation audit](./quality/VERIDARIUM_BACKEND_AUDIT_2026-11-29.md).
- [Agentic testing implementation guide](./ai/agentic-testing-demo.md).
- [Brand philosophy](./ai/VERIDARIUM_BRAND_PHILOSOPHY.md).

## System platform: ESSENTYS

ESSENTYS is the Debian-based system platform for standardized pharmacy workstations.

- [Architecture and system lifecycle](../essentys-os/ARCHITECTURE.md).
- [Development VM and Web Desktop](../essentys-os/web-desktop/README.md).

## Security, reference data and learning

- [ORJSON security advisory](./security/ORJSON_SECURITY_ADVISORY.md) and [migration record](./security/ORJSON_MIGRATION.md) — mitigation history, residual assurance and temporary-fork lifecycle.
- [International medicine and medical-device catalog sources](./catalog/INTERNATIONAL_CATALOG_SOURCES.md).
- [ADR-0008: international medicine and medical-device reference catalog](./adr/ADR-0008-international-medicine-and-device-reference-catalog.md).
- [Interview guide](./interview/README.md) and [Senior Python/AI curriculum](./interview/SENIOR_PYTHON_AI_CURRICULUM.md).

## Documentation map

| Directory | Purpose |
|---|---|
| `architecture/` | System context, component boundaries and repository architecture |
| `adr/` | Durable architecture decisions and their lifecycle |
| `ai/` | Mortarium, LangGraph, RAG, evaluation and AI system design |
| `workflows/` | Pharmacy business processes and domain rules |
| `guides/` | Environment setup, development and testing |
| `development/` | Frontend engineering and agent tooling |
| `operations/` | Production operations, incidents and releases |
| `deployment/` | Environment-specific deployment instructions |
| `devops/` | Roadmaps, benchmarks and Pharmacy Edge operations |
| `observability/` | Telemetry configuration and privacy controls |
| `quality/` | VERIDARIUM product and engineering documentation |
| `security/` | Security advisories and dependency lifecycle records |

## Documentation principles

- Document observed repository behavior; distinguish **implemented**, **proposed**, **planned** and **not validated**.
- Maintain one canonical procedure or contract per topic. Link to it rather than duplicating instructions.
- Keep architecture decisions in `adr/`, operational procedures in `operations/`, contributor procedures in `guides/`, and plans in `devops/`.
- Update the owning document when commands, paths, APIs or architectural invariants change.
- Never commit credentials, real patient/customer data, provider secrets or unredacted logs.
- Use synthetic examples. Clinical evaluation thresholds require qualified pharmacy/clinical review.
- Every production runbook must state its environment, preconditions, owner, verification and rollback/recovery boundary.
