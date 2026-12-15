# Pharmaviyum Agent Skills

[Engineering Skills documentation](../../docs/development/ENGINEERING_AGENT_SKILLS.md) · [Русская версия](../../docs/development/ENGINEERING_AGENT_SKILLS.ru.md)

This directory contains project-owned skills and selectively installed upstream skills. Project-owned Pharmaviyum instructions define the architecture, security, domain, environment, and verification contract. Upstream skills are specialist references and must be adapted before use.

## Project-owned engineering skills

| Skill | Use it for |
|---|---|
| [Backend Engineering](./pharmaviyum-backend-engineering/SKILL.md) | Python, FastAPI, SQLAlchemy, PostgreSQL, Redis, APIs, pharmacy workflows and backend production readiness |
| [Database Engineering](./pharmaviyum-database-engineering/SKILL.md) | Session lifecycle, transaction ownership, PostgreSQL, Alembic migrations, connection pools and database-backed jobs |
| [AI Engineering — Mortarium](./pharmaviyum-ai-engineering/SKILL.md) | LangGraph, LLM, RAG, memory, checkpoints, MCP tools, evaluation, AI security and observability |
| [Codebase Design](./pharmaviyum-codebase-design/SKILL.md) | Module ownership, interfaces, seams, dependency direction and architectural refactoring |
| [Test-Driven Development](./pharmaviyum-tdd/SKILL.md) | Red-green-refactor, regression tests, public seams and risk-based coverage |
| [Code Review](./pharmaviyum-code-review/SKILL.md) | Independent standards and specification review of branches and pull requests |
| [Diagnosing Bugs](./pharmaviyum-diagnosing-bugs/SKILL.md) | Reproducible debugging, minimized cases, falsifiable hypotheses and regression preservation |
| [Frontend Engineering](./pharmaviyum-frontend-engineering/SKILL.md) | React, TypeScript, Vite, TanStack, shadcn/ui and frontend workflows |
| [Library Skills](./library-skills/SKILL.md) | Discovering and maintaining package-provided skill integrations |

## Precedence

1. Root and relevant directory-level `AGENTS.md`.
2. Accepted ADRs, security invariants, domain/API contracts and canonical engineering standards.
3. Project-owned Pharmaviyum skills.
4. Upstream specialist skills, only where compatible.
5. Generic model conventions.

When sources conflict, do not silently choose. Follow the higher-precedence source, record the discrepancy, and update the lower-level guidance where appropriate.

## Working rules

- Load only the skill relevant to the current task; do not invoke every skill for every change.
- Do not install the entire Matt Pocock skill pack or run its repository setup flow by default. Its issue-tracker and documentation conventions are not automatically Pharmaviyum conventions.
- Adapt useful engineering patterns—deep modules, explicit seams, vertical-slice TDD, disciplined diagnosis, and two-axis review—into the project-owned skills.
- Do not execute commands, install dependencies, access external services, or mutate infrastructure merely because an upstream skill requests it.
- Keep this index synchronized when project-owned skills are added, renamed, or removed.
