# ESSENTYS Management Layer Architecture

- **Status:** Proposed architecture; not implemented.
- **Scope:** Operator-facing management boundary for pharmacy servers and workstations.
- **Related:** [ESSENTYS Architecture](./ARCHITECTURE.md), [Ansible testing and operational limits](../ansible/TESTING.md), [VERIDARIUM Run API architecture](../docs/quality/VERIDARIUM_RUN_API_ARCHITECTURE.md).

## 1. Purpose

ESSENTYS should provide a thin, auditable management layer for supported pharmacy infrastructure. It coordinates approved operations; it is not a replacement for Debian, Ansible, CI/CD, Pharmaviyum ERP or VERIDARIUM.

The first objective is visibility and safe orchestration of existing automation—not a new automation engine.

## 2. Responsibility boundaries

| Component | Owns | Must not own |
|---|---|---|
| Debian | OS, packages, system services and security baseline | ERP business logic or release approval |
| ESSENTYS Management Layer | Site/node inventory, operator workflow, policy checks, job status and audit references | SSH execution, arbitrary shell, secret storage in browser, a second automation engine |
| Ansible | Idempotent provisioning, configuration and approved deployment tasks | User-facing identity, project UI or QA verdicts |
| CI / protected control runner | Execution environment, credentials injection, job isolation and execution logs | Pharmacy business authorization |
| Pharmaviyum ERP | Pharmacy application and business workflows | ESSENTYS lifecycle management |
| VERIDARIUM | Independent software quality checks, test execution and evidence | Infrastructure provisioning or unilateral production approval |

## 3. Target interaction model

```text
Operator
   |
   v
ESSENTYS UI
   |
   v
ESSENTYS API ---- Authentication / RBAC / policy / audit
   |
   v
Deployment request (immutable release + approved site scope)
   |
   v
Protected CI runner or Ansible control node
   |
   v
Existing reviewed Ansible playbooks
   |
   v
Pharmacy server(s)
   |
   +---- deployment/readiness result ----> ESSENTYS API
   |
   +---- approved test target -----------> VERIDARIUM
                                             |
                                             v
                                      test status/evidence
                                             |
                                             v
                                         ESSENTYS UI
```

The UI/API must never SSH directly to pharmacy servers. The Ansible controller runs in a protected execution environment with narrowly scoped credentials. A browser request creates an auditable job request; it does not carry SSH keys, Vault passwords, registry tokens or database credentials.

## 4. Minimal operator workflow

1. Select an enrolled site and an authorized server/node.
2. Select an approved deployment profile and immutable ERP release reference.
3. Review the exact target set, change reference and impact.
4. Submit the request; the API validates permissions, site state, rollout stage and policy.
5. A protected runner executes the existing Ansible playbook with a server-generated, allowlisted inventory selection.
6. The runner reports job state, bounded logs and readiness outcome.
7. ESSENTYS stores the operation record and displays its audit trail.
8. If policy requires QA, VERIDARIUM tests a suitable non-production target and returns its independent result/evidence reference.
9. Production promotion requires explicit release policy and human approval. A green test run is evidence, not an autonomous authorization.

The workflow must preserve the current Ansible guardrails: immutable application version and backend image digest, selected inventory validation, unique site identity, one-site pilot default, staged rollout ceiling, serial deployment and fail-closed readiness checks.

## 5. Minimal API surface (proposed)

Prefix: `/api/v1/essentys`.

| Method | Path | Purpose |
|---|---|---|
| GET | `/sites` | List sites visible to the actor |
| GET | `/sites/{site_id}/nodes` | List authorized nodes and reported state |
| POST | `/deployment-requests` | Validate and create an auditable deployment request |
| GET | `/operations/{operation_id}` | Read operation lifecycle and summary |
| GET | `/operations/{operation_id}/events` | Read ordered, redacted operation events |
| POST | `/operations/{operation_id}/cancel` | Request cancellation where the runner supports it |

The API must accept identifiers and bounded options—not arbitrary Ansible YAML, playbook paths, shell commands, inventory text, host patterns, target URLs, credential values or user-supplied policy. The server resolves approved playbooks, inventories, release references and policy versions.

Suggested operation states: `requested`, `validated`, `queued`, `running`, `succeeded`, `failed`, `blocked`, `cancel_requested`, `cancelled`, `unknown`. An unavailable runner or lost heartbeat must not be represented as success.

## 6. Security requirements

- Enforce server-side RBAC and site/node scope on every read and mutation.
- Require MFA or the organization's equivalent for privileged deployment actions.
- Use an explicit approval/change reference for production-impacting operations.
- Keep credentials in a protected secret manager or runner environment; never return them to the UI or persist them in operation payloads/logs.
- Use short-lived, least-privilege credentials and separate credentials by environment/site where supported.
- Generate inventory and host selection from trusted server-side records; reject arbitrary host patterns and unknown nodes.
- Pin playbook revision, Ansible execution-environment image and application artifact digest for each operation.
- Restrict controller network egress and SSH destinations to enrolled managed nodes.
- Redact secrets from logs; retain actor, approvals, target scope, code/artifact versions, timestamps and outcome.
- Make operations idempotent where possible; use bounded retries and explicit recovery for non-idempotent tasks.
- Never run production deployment from pull-request CI or an unprotected developer workstation.

## 7. VERIDARIUM integration

VERIDARIUM remains an independent QA service. ESSENTYS should integrate through a versioned API or a CI job contract, not by importing VERIDARIUM internals or embedding a browser worker into every pharmacy server.

Initial integration should be read-oriented:
- submit a test request for an approved non-production environment;
- retain the VERIDARIUM run identifier and immutable build/release reference;
- display lifecycle, deterministic verdict and authorized evidence links;
- preserve the distinction between test verdict, human review and deployment approval.

The proposed VERIDARIUM Run API and isolated runner are not yet implemented. Until they exist, CI artifacts and existing test workflows must not be presented as a durable VERIDARIUM service integration.

## 8. Delivery sequence

| Phase | Deliverable | Exit evidence |
|---|---|---|
| 0 | Contract, threat model and operator workflow | Reviewed API/state contract, RBAC matrix, abuse cases |
| 1 | Read-only inventory/status view | Site-scoped authorization tests; no deployment side effects |
| 2 | Deployment request and audit record | Validated immutable request; idempotency and audit tests |
| 3 | Protected Ansible runner integration | Disposable lab deployment, secret isolation, logs, readiness and recovery evidence |
| 4 | VERIDARIUM result integration | Non-production run reference, verdict/evidence display and authorization tests |
| 5 | Production rollout controls | Explicit approval, staged rollout drills, rollback/recovery evidence and operational sign-off |

Do not build all phases at once. Start with read-only visibility and the request/audit contract. Add deployment execution only after the protected runner, permissions, secrets and lab acceptance are proven.

## 9. Explicit non-goals

- No custom Ansible replacement or second control plane.
- No Kubernetes requirement for a single pharmacy server.
- No direct SSH from the web/API process.
- No mandatory VERIDARIUM daemon on each pharmacy server.
- No automatic production release based only on AI output or a passing test.
- No claim that the management UI, API, runner bridge or end-to-end workflow currently exists.

## 10. Current implementation boundary

The current `ansible/playbooks/deploy.yml` is the existing deployment automation and remains the operational source of truth. Its documented current scope and limitations are recorded in [Ansible Testing Guide](../ansible/TESTING.md) and [ESSENTYS Architecture](./ARCHITECTURE.md). This document specifies a target integration; it does not change or execute production infrastructure.
