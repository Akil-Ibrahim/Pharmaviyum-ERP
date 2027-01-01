# Pharmaviyum — Pharmacy ERP

<p align="center">
  <img src="assets/pharmaviyum.png" alt="Pharmaviyum Pharmacy ERP" width="100%">
</p>

![Python](https://img.shields.io/badge/Python-3.15.0-blue)
![FastAPI](https://img.shields.io/badge/FastAPI-0.168.0-009688)
![React](https://img.shields.io/badge/React-19.3.1-61DAFB)
![TypeScript](https://img.shields.io/badge/TypeScript-6.x-3178C6)
![Vite](https://img.shields.io/badge/Vite-8.x-646CFF)

[English](README.md) · [Русский](README.ru.md)

Pharmaviyum is a pharmacy-focused ERP platform. It integrates CRM capabilities and brings together point of sale (POS), dispensing, inventory, procurement, product reference data, and pharmacy operations in one application.

## Product ecosystem

- **Pharmaviyum ERP** — the primary pharmacy operations platform.
- **Mortarium AI** — integrated AI assistance for pharmacists and pharmacy operations. It supports decision-making but does not authorize dispensing or replace professional judgment.
- **VERIDARIUM** — a separate Quality Engineering and Agentic Testing platform used to validate software quality, including Pharmaviyum and its AI workflows.
- **ESSENTYS** — Pharmaviyum's Enterprise Workstation Platform for pharmacy infrastructure, based on Debian. Its target capabilities include workstation standardization, provisioning, configuration, security hardening, and lifecycle management; the current Debian/QEMU bootstrap and workstation profile remain experimental and require validation. Shared Ansible automation is the intended mechanism for applying and maintaining configuration. Windows compatibility is a required target; Android is the mobile POS/terminal target, with other Linux distributions supported selectively for server and terminal environments. See [architecture](essentys-os/ARCHITECTURE.md).

See the [product ecosystem overview](docs/PRODUCT_ECOSYSTEM_OVERVIEW.md) for product boundaries and relationships.

## Where to go next

- **Want to run Pharmaviyum locally?** Start with [Quick start](#quick-start).
- **Want to understand the system?** Read [Architecture at a glance](#architecture-at-a-glance) and the [architecture vision](docs/architecture/pharmaviyum-architecture.en.md).
- **Want to contribute or change code?** Follow the [Development and Testing Handbook](docs/guides/DEVELOPMENT_AND_TESTING.md) and [Engineering Handbook](docs/ENGINEERING_HANDBOOK.md).
- **Want to deploy or operate it?** Use the [Demo deployment runbook](docs/deployment/FASTAPI_CLOUD.md) or the [Production operations runbook](docs/operations/PRODUCTION_OPERATIONS_RUNBOOK.md). These are separate environments and procedures.

## Core capabilities

- Pharmacy workflows: patients, prescriptions, dispensing, POS, and audit trails.
- Inventory: products, batches, FEFO handling, expiry control, and stock movements.
- Procurement: suppliers, purchase orders, goods receiving, and replenishment.
- Pharmacy Edge direction: site-level operations and controlled synchronization with Central services; offline support is workflow- and policy-dependent.
- Mortarium AI: retrieval-augmented generation (RAG), source-aware responses, and controlled tool integration.

Capabilities and rollout maturity vary. Documentation distinguishes implemented behavior from proposed architecture and validation targets; a feature description is not, by itself, evidence of production readiness.

## Architecture at a glance

```text
React + TypeScript + Vite
          |
          v
      FastAPI API
          |
   +------+------+----------------+
   |             |                |
   v             v                v
PostgreSQL    Redis          Mortarium AI
 + pgvector   / state        LangGraph / RAG
   |
   v
Background workers
```

The backend application entry point is `src.pharmaviyum.main:app`. The architecture documentation describes component responsibilities, trust boundaries, data ownership, and the Central/Edge model.

- [Architecture vision](docs/architecture/pharmaviyum-architecture.en.md)
- [Repository structure guide](docs/architecture/repository-structure.md)
- [Technology stack and glossary](docs/technology-stack.md)
- [FastAPI backend strategy (ADR-0009)](docs/adr/ADR-0009-fastapi-primary-backend.md)

## Backend strategy

FastAPI is the primary backend foundation for Pharmaviyum's API-first ERP and controlled Mortarium AI integration. The platform is modernized incrementally: Pharmaviyum expands its own capabilities while coexisting and integrating with the existing Skarb/1C environment through explicit data ownership, synchronization, reconciliation, and operational controls. See [ADR-0009](docs/adr/ADR-0009-fastapi-primary-backend.md).

## Quick start

The Docker Compose stack is for local development only. It is not a Production deployment.

### Prerequisites

- Git
- Docker Engine and Docker Compose v2
- For native development: CPython 3.15.0, [uv](https://docs.astral.sh/uv/), and [Bun](https://bun.sh/)

### Run the local stack

```bash
git clone https://github.com/Akil-Ibrahim/Pharmaviyum-ERP.git
cd Pharmaviyum-ERP
cp .env.example .env
docker compose up --build -d
docker compose ps
```

Review `.env` before startup. Use only local development services and synthetic data. Never point the Compose environment at Demo or Production databases, Redis instances, credentials, or patient data.

Local endpoints:

- API documentation: http://localhost:8000/docs
- OpenAPI schema: http://localhost:8000/openapi.json
- Mailpit: http://localhost:8025
- Jaeger: http://localhost:16686

Useful commands:

```bash
docker compose logs -f api
docker compose down
```

`docker compose down` preserves named volumes. Use `docker compose down -v` only when intentionally deleting local persistent data.

## Native development

For the full environment contract and troubleshooting, follow the [Environment Setup guide](docs/guides/ENVIRONMENT_SETUP.md).

Backend:

```bash
uv sync --frozen
uv run alembic upgrade head
uv run uvicorn src.pharmaviyum.main:app --reload --port 8000
```

Frontend:

```bash
cd frontend/shadcn-admin
bun install --frozen-lockfile
bun run dev
```

Run migrations only against the intended local or test database. Never copy Production credentials into a development environment.

## Quality checks

Backend:

```bash
uv run ruff check .
uv run black --check .
uv run isort --check-only .
uv run mypy --explicit-package-bases src
uv run pytest
```

Frontend:

```bash
cd frontend/shadcn-admin
bun run lint
bun run test
bun run test:e2e
bun run build
```

Use the [Development and Testing Handbook](docs/guides/DEVELOPMENT_AND_TESTING.md) and [Testing Guide](docs/guides/TESTING.md) for test scope, CI gates, and evaluation procedures. RAG evaluation dependencies are isolated in the Python `eval` dependency group and are not part of the production runtime.

## Engineering lifecycle and release evidence

For non-trivial changes, follow the [Engineering Handbook](docs/ENGINEERING_HANDBOOK.md): define scope and invariants, implement the smallest safe change, update the relevant documentation, and review evidence for the exact commit.

```text
Change / Pull Request
        |
        v
Required CI gates
(static analysis, architecture contracts, tests,
security and applicable AI / frontend checks)
        |
        v
Review and merge to main
        |
        v
Gated FastAPI Cloud Demo workflow
        |
        v
Post-release verification
(version, health, critical workflows, telemetry)
```

Production is a separate release path: it requires the approved Pharmacy Edge / Ansible procedure and operator-controlled inventory. A successful CI run proves only that the configured checks passed for that exact revision; skipped checks, live deployment, site acceptance and Production readiness must be assessed separately.

See the [Engineering Handbook](docs/ENGINEERING_HANDBOOK.md), [Demo deployment runbook](docs/deployment/FASTAPI_CLOUD.md), [Production operations runbook](docs/operations/PRODUCTION_OPERATIONS_RUNBOOK.md), and [Release runbook](docs/operations/RELEASE_RUNBOOK.md).

## Demo and deployment

- **Public Demo:** https://pharmaviyum-erp.fastapicloud.dev
- **Demo status:** https://pharmaviyum-erp.fastapicloud.dev/system-status

Demo access is not published in this repository. Request an authorized temporary account from the project owner. The Demo must use synthetic data only; do not enter real patient, prescription, customer, or confidential pharmacy information.

**Environment boundary:**
- FastAPI Cloud hosts the public Demo only.
- Production application releases use the repository's Ansible deployment approach for the pharmacy server.
- Local Compose, CI, Demo, and Production are separate environments. Never reuse credentials or data between them.

See the [FastAPI Cloud Demo runbook](docs/deployment/FASTAPI_CLOUD.md), [Production operations runbook](docs/operations/PRODUCTION_OPERATIONS_RUNBOOK.md), and [Release runbook](docs/operations/RELEASE_RUNBOOK.md). Public deployment documentation does not include Production host inventory, site credentials, or execution approvals.

## Documentation

The [documentation index](docs/README.md) is the entry point to the detailed engineering documentation.

| Topic | Guide |
|---|---|
| Engineering standards and change lifecycle | [Engineering Handbook](docs/ENGINEERING_HANDBOOK.md) |
| Architecture and repository boundaries | [Architecture documentation](docs/architecture/) |
| Pharmacy workflows and domain rules | [Workflow specifications](docs/workflows/) |
| AI, RAG, and Mortarium | [AI documentation](docs/ai/) |
| Environment and development | [Environment Setup](docs/guides/ENVIRONMENT_SETUP.md) · [Development & Testing](docs/guides/DEVELOPMENT_AND_TESTING.md) |
| Security | [Security documentation](docs/security/) |
| Operations and releases | [Operations documentation](docs/operations/) |

## Project status and data safety

Pharmaviyum is under active development. The public repository and Demo are intended for technical evaluation and demonstration; they must not be treated as proof that every described capability is production-ready or compliant with a particular jurisdiction.

Use synthetic data in development and Demo environments. Protect secrets, patient information, and operational credentials. Report security concerns privately to the project owner; do not publish exploitable vulnerability details in public issues.

## Intellectual property

© 2026 Pharmaviyum. All rights reserved.

This repository is publicly viewable for technical evaluation. No license to reproduce, distribute, modify, or commercially use its contents is granted unless an explicit license or written permission states otherwise. The Production implementation and confidential materials are governed by separate agreements, including applicable confidentiality obligations.
