# Repository Agent Instructions — Pharmaviyum ERP/CRM

## Project context
- Pharmacy ERP/CRM with a FastAPI backend and React/TypeScript admin frontend.
- Backend source: `src/pharmaviyum/`; tests: `tests/`.
- Frontend: `frontend/shadcn-admin/`.
- Python dependencies and tooling are managed with `uv` and `pyproject.toml`; do not introduce or update a separate `requirements.txt`.
- The application currently requires exact CPython `3.15.0` in `pyproject.toml` and the root `.python-version`; keep agent guidance synchronized with those manifests and do not broaden the pin without an approved compatibility change. Ansible controller tooling may use a separate Python version.
- API client generation script: `scripts/generate-api-client.sh`. It expects a local backend at `http://localhost:8000` and writes generated code under `frontend/shadcn-admin/src/client/`.

## Non-negotiable safety rules

The canonical environment and documentation rules are maintained in [Documentation Governance](docs/DOCUMENTATION_GOVERNANCE.md) and the [Production/Demo infrastructure baseline](docs/deployment/PRODUCTION_DEMO_INFRASTRUCTURE_BASELINE.md).
- Never commit directly to `main`; work on a descriptive feature/fix branch and open a PR.
- This repository contains the public Demo implementation. The private Production implementation/source and confidential business logic remain under NDA and are not part of this repository.
- FastAPI Cloud is used for the public Demo only. Production application releases target the pharmacy server through reviewed Ansible playbooks and approved private Production artifacts; never direct a Demo workflow or FastAPI Cloud deployment at Production.
- Never deploy, trigger Production actions, change FastAPI Cloud Demo settings, or run destructive database operations unless the user explicitly requests that exact action. Live Production inventory, credentials and execution approvals remain operator-controlled.
- Treat Production data, credentials, patient data, prescriptions and tenant-specific data as sensitive. Never print or commit real secrets, tokens, Production credentials or private data. Public Demo test credentials are an exception only when explicitly approved by the repository owner, clearly labelled Demo-only and isolated from Production; never reuse them in any other environment.
- Do not run write-load tests against production or public endpoints. Prefer local/test databases and explicit test fixtures.
- Before changing migrations, auth, permissions, tenant isolation, dispensing, inventory, batch/expiry, or stock movements, inspect adjacent code and tests and explain data-integrity implications.
- Do not bypass failing CI checks, weaken tests, or change quality gates just to make a workflow pass.
- Do not claim a command, test, deployment, or health check passed unless you actually ran it and saw the result.

## Engineering approach
1. Inspect relevant code, tests, API schemas, and recent changes before editing. Keep changes minimal and consistent with existing patterns.
2. State a short plan for multi-file or risky work. Prefer incremental changes with focused tests.
3. Preserve auditability and transactional integrity for POS, dispensing, FEFO, inventory, receiving, procurement, transfers, prescriptions, and expiry handling.
4. For Mortarium AI/RAG, preserve tenant isolation, access control, grounding/citations, structured-output validation, guardrails, and evaluation coverage. Never expose one tenant's context to another.
5. Keep API contracts and frontend types aligned. Do not hand-edit generated client output when it can be regenerated from OpenAPI.
6. Avoid broad refactors, unrelated formatting, speculative dependencies, and country-specific assumptions unless requested.
7. Report files changed, commands actually run, test outcomes, and unresolved risks/blockers.

## Agent skills

Use the project-owned skill index at `.agents/skills/README.md` to select focused specialist guidance for backend, Mortarium AI, architecture, TDD, code review, debugging, and frontend work. Load only the skills relevant to the task. Project skills supplement these root instructions; they do not override them or grant additional permissions.

## Backend checks
Run from repository root as appropriate:
- `uv run --locked ruff check src/ tests/`
- `uv run --locked black --check src/ tests/`
- `uv run --locked isort --check-only --diff --profile black src/ tests/`
- `uv run --locked mypy --explicit-package-bases src/pharmaviyum/`
- `uv run --locked pytest` (prefer focused tests first; run the full suite when practical)

Do not auto-format unrelated files. Use the repository's pinned tooling from `pyproject.toml`.

## Frontend checks
Run from `frontend/shadcn-admin/` using the repository's existing package manager and lockfile:
- `bun run lint`
- `bun run format:check`
- `bun run test`
- `bun run build`

Check the lockfile and CI workflow before installing dependencies or switching package managers. Do not update dependencies merely to resolve an unrelated failure.

## High-risk workflows to verify
- Authentication and authorization, including tenant boundaries.
- POS/dispensing and stock/batch updates in a transaction.
- FEFO selection and expiry/batch constraints.
- Receiving, procurement, transfers, and audit trail.
- OpenAPI/frontend API-client contract consistency.
- Mortarium AI/RAG retrieval quality, citations, validation, access control, and tenant isolation.

## Git workflow
- Check `git status` before editing and before committing; preserve user changes.
- Do not reset, clean, force-push, amend unrelated commits, or discard user work.
- Keep the PR focused and include validation results and known limitations.
- Wait for required checks and review before merge. Do not merge or deploy automatically.
