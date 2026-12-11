# Pharmaviyum Demo deployment to FastAPI Cloud

This runbook documents the public Demo deployment only. The workflow at .github/workflows/deploy-fastapi-cloud.yml must never target Production. Production application releases use the public Ansible playbooks in this repository to deploy the same application technology stack to the pharmacy server. General rollout, backup, health-check and rollback procedures are documented in the Pharmacy Edge guide and Production runbooks. Real Production inventory, host addresses, SSH access, per-site credentials, live migration approvals and site-specific execution approvals remain outside this public repository and under operator control.

## 1. Environment boundary

- Public Demo hosting: https://pharmaviyum-erp.fastapicloud.dev.
- Demo uses FastAPI Cloud and isolated Demo PostgreSQL/pgvector and Redis services.
- Demo data must be synthetic. Never connect Demo to Production databases, Redis, identity providers, signing secrets or API credentials.
- The application supports development, staging and production runtime values. The hosted Demo uses ENVIRONMENT=staging to retain staging/production-grade security validation without claiming that it is the Production environment.
- Production uses the same application technology stack, except that it is hosted and deployed on a separately managed platform. Provider details and Production operations are outside this repository.

## 2. Demo deployment workflow

The workflow is triggered by pushes to `main`, `workflow_dispatch`, and `ready_for_review`/`synchronize` pull-request events targeting `main`. The pull-request trigger can create a workflow run for other PR head branches too; the `deploy` job condition is the gate that permits an actual pre-merge Demo deployment only for a non-draft PR from the same repository whose head branch is exactly `feat/agentic-testing-demo`. Other PR events may create a run with the deploy job skipped. The job builds the frontend, verifies CI for the exact selected commit, checks the isolated Demo database schema without changing it, deploys to the Demo FastAPI Cloud application, and runs HTTP smoke checks.

The workflow path is:

Pull request -> required CI and security checks -> merge to main -> automatic Deploy Demo to FastAPI Cloud workflow -> Demo environment approval (if configured) -> deploy and Demo smoke checks -> inspect logs and verify the live Demo. An explicitly requested manual run may use workflow_dispatch from main.

A push to main does trigger the Demo workflow automatically. workflow_dispatch remains available for an explicitly requested manual run. This workflow does not deploy Production and does not apply Alembic migrations.

## 3. GitHub Actions secrets

Configure these secrets for the protected GitHub Actions environment demo-pharmaviyum-erp:

- FASTAPI_CLOUD_DEMO_TOKEN — deploy token dedicated to the Demo application.
- FASTAPI_CLOUD_DEMO_APP_ID — FastAPI Cloud application ID for the Demo application only.
- DEMO_DATABASE_URL — connection URL for the isolated Demo database, used for read-only schema compatibility checks.
- VITE_CLERK_PUBLISHABLE_KEY — optional public frontend build key, only if required by the current sign-in configuration.

Do not reuse Production credentials or point any Demo secret at a Production resource. The workflow reads only the Demo-specific GitHub secrets listed above. At deploy time, the Demo token and app ID are mapped to the standard FASTAPI_CLOUD_TOKEN and FASTAPI_CLOUD_APP_ID environment variable names expected by the FastAPI Cloud CLI. For the read-only schema check, DEMO_DATABASE_URL is mapped to the DATABASE_URL process variable. No Production GitHub secret is referenced.

## 4. Demo FastAPI Cloud application configuration

Configure the Demo application Environment Variables separately from Production:

| Variable | Demo requirement |
|---|---|
| ENVIRONMENT | staging (the supported secure runtime profile used by Demo) |
| DEBUG | false |
| LOG_LEVEL | INFO |
| DATABASE_URL | Isolated Demo PostgreSQL async URL |
| PGVECTOR_DATABASE_URL | Demo PostgreSQL/pgvector URL |
| REDIS_URL | Dedicated Demo managed Redis endpoint |
| SECRET_KEY | Unique Demo-only random secret, at least 32 characters |
| CORS_ORIGINS | Exact Demo HTTPS origin |
| USE_CLOUD_LLM | true when the Demo AI profile is enabled |
| CLOUD_LLM_PROVIDER | qwencloud when using the documented Demo profile |
| QwenCloud variables | Demo API key, endpoint, model, timeout and quota guard according to the QwenCloud Demo guide |

The Demo database, vector store and Redis must be provisioned independently. FastAPI Cloud hosting does not provision these services. Verify actual hosted database and extension versions separately; do not treat compatibility targets as observed versions.

## 4. Legacy Demo credential incident status

A shared Demo credential was previously present in Git history. Removing its value from the current README does not revoke it and is not credential rotation. As of the latest repository-only verification, hosted Demo credential rotation, rejection of the old value, and authentication-log review have not been confirmed. Issue #489 therefore remains an open security gate until an operator completes rotation outside this repository, verifies the old credential is rejected, reviews account scope and access logs, and records non-secret evidence. Never post secret values or sensitive log contents in GitHub.

## 5. Manual deployment procedure

1. Merge the reviewed change to main after all required CI checks pass.
2. Open the Deploy Demo to FastAPI Cloud workflow in GitHub Actions.
3. Dispatch it from main with an approved Demo change/ticket reference.
4. Complete approval for the demo-pharmaviyum-erp environment if configured.
5. Confirm the workflow completed successfully and verify the live Demo.

The workflow checks out the exact selected commit and embeds its SHA as build metadata; builds the React frontend and stages the static assets; waits for successful CI for that exact main commit; validates the Demo-only deploy token, app ID and database URL; checks the Demo Alembic schema heads and required inventory ledger table using read-only queries; submits the deployment to FastAPI Cloud; waits until /version reports the expected commit, staging for core/application/auth environments, debug disabled and CPython 3.15.0; and checks /health, /ready, frontend SPA routes, invalid-credential handling and protected POS access.

The workflow must fail closed if any required Demo secret is missing or if the live runtime does not match the expected commit and Demo profile.

## 6. Database migrations and data safety

The Demo deployment workflow does not run Alembic migrations. Schema changes require a separately reviewed and approved Demo database operation, a verified backup/restore path and post-migration validation.

Production migrations and Production database operations are not performed by this workflow and are not configured through this public repository. Do not copy Production connection strings, migration credentials or environment variables into Demo.

A successful deployment does not seed a medicine catalog or create pharmacy business data. Use only the documented synthetic-data import and verification procedures.

## 7. Runtime and operational limits

- The workflow pins CPython 3.15.0; verify the deployed /version response rather than assuming the requested version is active.
- Native FastAPI Cloud does not automatically install the system OCR packages from the Dockerfile. Validate OCR separately or use an external OCR service.
- Celery workers/Beat and external OTLP collectors are not started by this web deployment workflow.
- A green CI or deployment run is not evidence that every pharmacy workflow, AI provider quota, OCR process, worker, Edge/offline mode or capacity target is production-ready.

## 8. Security rules

- Keep Demo credentials separate from Production and least-privileged.
- Use synthetic data only; never place patient, prescription, customer or pharmacy transaction data in Demo unless explicitly synthetic.
- Never publish secrets, connection strings or unredacted operational logs.
- Do not bypass branch protection, CI, environment approvals or release gates.
- Never use this workflow to deploy or modify Production.
