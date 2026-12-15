# Engineering Agent Skills — Pharmaviyum

[English](ENGINEERING_AGENT_SKILLS.md) · [Русский](ENGINEERING_AGENT_SKILLS.ru.md)

## Purpose

This guide describes the project-owned agent-skill library for backend, architecture, quality, security, and Mortarium AI engineering. It complements—not replaces—the repository instructions, Engineering Handbook, ADRs, domain contracts, tests, and CI.

The objective is a small, composable set of specialist skills that consistently apply Pharmaviyum's engineering constraints. It is not a large collection of generic prompts and does not grant agents additional operational permissions.

## Authoritative entry points

- [Root agent instructions](../../AGENTS.md) — repository-wide safety, workflow and quality gates.
- [Skills index](../../.agents/skills/README.md) — project-owned and managed skill navigation.
- [Engineering Handbook](../ENGINEERING_HANDBOOK.md) — change lifecycle, architecture/data invariants, verification and release discipline.
- [Backend Dependency Map](../architecture/BACKEND_DEPENDENCY_MAP.md) — targeted static inventory of backend imports, database/session ownership, UoW contracts, API boundaries and migration paths.
- [Backend Engineering skill](../../.agents/skills/pharmaviyum-backend-engineering/SKILL.md).
- [Database Engineering skill](../../.agents/skills/pharmaviyum-database-engineering/SKILL.md) — session lifecycle, transaction ownership, schema evolution and database operations.
- [Mortarium AI Engineering skill](../../.agents/skills/pharmaviyum-ai-engineering/SKILL.md).
- [Frontend Agent Skills guide](./FRONTEND_AGENT_SKILLS.md) — frontend-specific upstream integrations and constraints.
- [Internal AI engineering guidelines](../internal/PHARMAVIYUM_AI_GUIDELINES.md) — AI coding-agent security and architecture requirements.

## Project-owned skills

| Skill | Scope | Typical trigger |
|---|---|---|
| [Backend Engineering](../../.agents/skills/pharmaviyum-backend-engineering/SKILL.md) | Python, FastAPI, Pydantic, SQLAlchemy, PostgreSQL, Alembic, Redis, Celery and pharmacy domain logic | Backend feature, API, persistence or production-readiness change |
| [Database Engineering](../../.agents/skills/pharmaviyum-database-engineering/SKILL.md) | Async sessions, transaction ownership, PostgreSQL schema design, Alembic migrations, connection pools and database-backed jobs | Transaction, persistence, migration, query, pool or database reliability change |
| [AI Engineering — Mortarium](../../.agents/skills/pharmaviyum-ai-engineering/SKILL.md) | LangGraph, LLM integrations, RAG, memory/checkpoints, MCP tools, evaluation, privacy and observability | AI/RAG/agent behavior or architecture change |
| [Codebase Design](../../.agents/skills/pharmaviyum-codebase-design/SKILL.md) | Module depth, interface design, seams, adapters, ownership and dependency direction | Non-trivial refactor or architecture/interface decision |
| [Test-Driven Development](../../.agents/skills/pharmaviyum-tdd/SKILL.md) | Red-green-refactor, meaningful tests, public seams and domain/security regression coverage | Feature implementation or bug fix |
| [Code Review](../../.agents/skills/pharmaviyum-code-review/SKILL.md) | Two-axis review: repository standards and specification fit | Branch/PR review or pre-merge quality assessment |
| [Diagnosing Bugs](../../.agents/skills/pharmaviyum-diagnosing-bugs/SKILL.md) | Reproduction loop, minimization, falsifiable hypotheses and regression test | Difficult, intermittent or performance-related defect |

Frontend engineering and Library Skills remain separately documented and linked from the [skills index](../../.agents/skills/README.md).

## Recommended workflow

1. **Understand the change.** Read root instructions, identify domain owner, risk, API/data contracts and relevant ADRs.
2. **Design the seam.** Use Codebase Design when ownership, interface depth, dependency direction or testability is materially affected.
3. **Implement in vertical slices.** Use TDD for one behavior at a time; avoid speculative bulk implementation.
4. **Diagnose evidence-first.** For difficult defects, establish a red-capable reproduction before changing code or promoting hypotheses.
5. **Review independently.** Check Standards and Specification separately against a pinned diff and exact head SHA.
6. **Verify and document.** Run relevant repository checks, report exact outcomes, update canonical English docs and maintained Russian companions.

Not every task needs every skill. A small documentation correction does not require a full architecture/TDD/debugging workflow. A change to tenant isolation, patient context, inventory, dispensing, financial operations, migrations, or AI tool authorization requires the relevant specialist rules and stronger negative/failure-path evidence.

## Relationship to Matt Pocock's skills

The project adopts selected engineering practices from [mattpocock/skills](https://github.com/mattpocock/skills): deep-module design, explicit test seams, vertical-slice TDD, disciplined debugging, and separate standards/specification review.

We do **not** install the complete upstream pack or run `setup-matt-pocock-skills` automatically. That setup can introduce issue-tracker labels, document layouts, and workflows that are not established Pharmaviyum contracts. The project-owned skills are original adaptations aligned with the existing modular monolith, Python 3.15.0 pin, `uv`, pytest, Mortarium architecture, pharmacy invariants, and Demo/Production boundary.

Upstream material is a reference, not an authority. Review its current contents, license, dependencies, commands and assumptions before vendoring or installing anything. Do not execute upstream shell commands merely because they appear in a skill.

## Other upstream references assessed

- [suleyman/fullstack-agent-skills — Python FastAPI](https://github.com/suleyman/fullstack-agent-skills/tree/main/skills/python-fastapi) is an MIT-licensed specialist reference. Its useful ideas include explicit operation-specific schemas, authorization-aware queries, async I/O discipline, migration separation, and idempotent background work.
- It is **not installed wholesale**. Its sample layout assumes `app/`, its API serialization conventions and authentication/password stack are project-specific. Its transaction guidance prescribes service-owned commits, which must not be imposed on Pharmaviyum without first tracing current session and transaction ownership. A read-only source inspection verified one canonical async engine/session factory, compatibility exports, several dependency wrappers, and distinct UoW contracts. A subsequent targeted code search returned UoW definitions but no production constructors/call sites, and returned the `uow_scope()` helper definition only; this is not exhaustive proof that dynamic consumers do not exist. Direct commits were also found in auth CRUD helpers and API workflows. The more precise evidence, existing test inventory, and unresolved questions are recorded in the [Backend Dependency Map](../architecture/BACKEND_DEPENDENCY_MAP.md) and Database Engineering skill.
- [VoltAgent/awesome-agent-skills](https://github.com/VoltAgent/awesome-agent-skills), [anthropics/skills](https://github.com/anthropics/skills), and [github/awesome-copilot](https://github.com/github/awesome-copilot) are discovery/reference catalogs, not dependencies to install in bulk.
- LangGraph, OpenAI Agents SDK, LlamaIndex, DSPy, and Arize Phoenix are frameworks or platforms rather than interchangeable SKILL.md packages. Mortarium already has an established LangGraph architecture; adding another orchestration, retrieval, evaluation, or observability platform requires a concrete gap, compatibility review, and accepted ADR.

These assessments are selective and do not represent a comprehensive repository survey.

## Precedence and safety

Follow this precedence:

1. Root and relevant directory-level `AGENTS.md`.
2. Accepted ADRs, security invariants, domain/API contracts and canonical engineering standards.
3. Project-owned Pharmaviyum skills.
4. Compatible upstream specialist guidance.
5. Generic model conventions.

Skills do not authorize deployments, Production access, destructive database actions, dependency installation, paid-provider calls, or infrastructure changes. Obtain explicit approval for the exact restricted action as required by root instructions.

## Verification status

This document describes the intended skill library and workflow. The existence of a skill file does not prove that an agent invoked it correctly, that its guidance has been validated against every code path, or that the application is production-ready. Report actual commands, tests, CI results, and runtime evidence separately.
