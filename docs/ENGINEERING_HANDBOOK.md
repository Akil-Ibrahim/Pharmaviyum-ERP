# Engineering Handbook

**Audience:** engineers, reviewers, technical leads and operators working on the public Pharmaviyum repository.  
**Status:** contributor and review standard; it does not certify Production readiness.  
**Canonical language:** English. The Russian companion is maintained in the same change.

This handbook is the shortest route from a repository change to a safely reviewed, testable and operable release. It is an entry point, not a second copy of the detailed runbooks. Follow the linked canonical procedure for each activity.

## 1. System boundaries

- **Public repository:** demonstration implementation, engineering contracts, reusable automation and synthetic examples.
- **Public Demo:** hosted at [pharmaviyum-erp.fastapicloud.dev](https://pharmaviyum-erp.fastapicloud.dev); isolated from Production and restricted to synthetic data.
- **Production:** separately controlled pharmacy-server deployment using the reviewed Ansible automation contract. Real inventories, host access, site credentials, approvals and confidential implementation details are not public.
- **Product boundaries:** Pharmaviyum ERP is the pharmacy operations platform; Mortarium AI is its integrated AI capability; VERIDARIUM is the quality-engineering platform used to validate software and AI workflows.

FastAPI Cloud is the Demo hosting target in this repository. Do not describe it as the Production hosting platform. Do not infer that public Ansible playbooks prove a Production site has been deployed.

## 2. Source-of-truth hierarchy

When documentation conflicts, use the highest available source and record unresolved ambiguity:

1. **Executable repository facts:** application source, dependency manifests and lockfiles, migrations, Docker/Compose, deployment automation and CI workflows.
2. **Approved environment configuration:** isolated Demo configuration or separately approved Production configuration. Never derive Production secrets or settings from Demo.
3. **Exact-revision evidence:** CI results, test reports, image digests, runtime `/version`, health/readiness, smoke tests, restore drills and site acceptance.
4. **Accepted architecture contracts:** ADRs, domain contracts, API/event schemas and security invariants. Acceptance of an ADR is not proof of implementation.
5. **Canonical requirements:** workflow specifications, sizing assumptions, SLO definitions and traceability matrices.
6. **Runbooks and guides:** procedures must match the higher-level sources above.
7. **README and presentation material:** summaries link to canonical sources and must not create a competing technical specification.

If evidence is missing, say **unknown**, **not verified** or **planned**. Do not convert an assumption into a fact by repeating it in multiple documents.

## 3. Change lifecycle

Every non-trivial change should follow this sequence:

1. **Frame the change.** Identify the user/business outcome, affected domain, risk, environment and explicit non-goals.
2. **Trace ownership.** Locate the owning module, API contract, data model, migration, tests, runbook and relevant ADR. Avoid cross-domain writes that bypass domain services.
3. **Define invariants.** State what must remain true for authorization, tenant scope, patient context, inventory/financial integrity, idempotency, auditability and privacy.
4. **Choose the smallest safe design.** Preserve the modular-monolith boundary unless measured scaling, isolation or ownership evidence justifies extraction.
5. **Implement and test.** Add negative, failure-path and regression tests—not only happy-path tests. Use synthetic data.
6. **Update documentation in the same change.** Update the canonical document and its EN/RU companion when one exists, plus indexes and cross-links.
7. **Review evidence.** Report exact commit SHA, commands/checks run, results, skipped checks and unresolved risks.
8. **Release through the correct environment path.** A push to `main` automatically triggers the gated FastAPI Cloud Demo workflow; `workflow_dispatch` is an additional manual trigger. Production uses separately approved Pharmacy Edge/Ansible procedures and operator-controlled inventory.
9. **Verify after release.** Check version identity, health/readiness, authentication boundaries, critical workflows, telemetry and rollback readiness.

## 4. Architecture and data invariants

The following are review constraints, not claims that every target capability is already complete:

- **Modular monolith first:** enforce domain boundaries inside the FastAPI application; do not introduce microservices without evidence.
- **PostgreSQL is durable truth:** Redis may accelerate or coordinate work, but must not be the sole record of a sale, stock movement or other durable business transaction.
- **Authorization is server-side:** derive pharmacy/tenant scope from authenticated membership; never trust a caller-supplied tenant identifier as authorization.
- **Patient scope is explicit:** patient-scoped state, memory and checkpoints must not bleed across patients or into the no-patient scope.
- **Inventory is auditable:** stock mutations require an attributable, durable business operation and reconciliation strategy; do not bypass the inventory domain contract.
- **Asynchronous work is replay-safe:** use durable event/outbox contracts, idempotency, versioning, retry limits and poison-message handling where applicable.
- **AI is bounded and reviewable:** preserve retrieval provenance, validate citations, constrain tools and permissions, test prompt-injection boundaries, and keep professional decisions with qualified staff.
- **Privacy applies to telemetry:** logs, traces, prompts, retrieved content, exports, test fixtures and support workflows must follow data classification and redaction rules.

Before changing an invariant, update or propose the relevant ADR and add tests that would fail if the invariant regressed.

## 5. Verification standard

Use the narrowest relevant checks locally, then rely on required CI for the full merge gate.

| Evidence level | What it proves | What it does not prove |
|---|---|---|
| Static analysis / type checks | Selected source properties satisfy configured rules | Runtime correctness or business behavior |
| Unit tests | Isolated logic meets asserted examples | Real dependency integration |
| Integration tests | Selected components work together with test dependencies | Full user journey or production topology |
| End-to-end tests | An asserted user workflow works in the test environment | Production capacity, live-provider behavior or recovery |
| Exact-SHA CI | The configured jobs passed for that revision | Jobs skipped, unconfigured risks or live deployment |
| Deployment smoke test | Selected endpoints/workflows respond on the deployed revision | Full business acceptance or sustained reliability |
| Operational verification | Controlled environment evidence for telemetry, recovery, security and rollback | Other sites, versions or untested operating conditions |
| Production acceptance | Approved evidence for a specific site and release | Universal regulatory compliance or fleet-wide capacity |

A green badge is not a substitute for the underlying workflow result. Always distinguish **passed**, **failed**, **skipped**, **not run** and **not applicable**. Link evidence to the exact commit and environment.

### Minimum review checklist

- [ ] Scope, risk, owner and rollback/recovery boundary are stated.
- [ ] Authorization, tenant and patient boundaries are enforced server-side.
- [ ] Data integrity, transaction boundaries and idempotency are covered.
- [ ] Negative and failure-path tests are included where relevant.
- [ ] Security and dependency scans are reviewed; findings are not silently suppressed.
- [ ] Migrations are backward-compatible or have an approved migration/rollback plan.
- [ ] Logs, traces and metrics are useful without leaking secrets or sensitive data.
- [ ] Documentation, indexes, links and translations are updated.
- [ ] CI evidence is for the exact PR head SHA; skipped jobs are disclosed.
- [ ] Demo and Production release paths are not conflated.

## 6. Security and sensitive data

- Never commit credentials, tokens, connection strings, private host inventory, recovery codes or real patient/customer data.
- Treat any exposed credential as compromised: revoke or rotate it, inspect scope and access history, and assess Git history, forks, caches and artifacts. Removing a value from the latest file is not revocation.
- Demo accounts must be temporary, individually scoped and least-privileged. Demo data must be synthetic.
- Do not use real patient data in fixtures, screenshots, logs, issue reports or AI evaluation corpora unless an explicitly approved legal and security process authorizes it.
- Do not claim HIPAA, GDPR or other regulatory compliance from architecture documents or technical controls alone. Compliance requires jurisdictional assessment, accountable processes and evidence.
- Do not disable security gates to make a pipeline green. Resolve findings or document an explicit, time-bounded risk acceptance by an authorized owner.

## 6.1 GitHub merge-governance status

A read-only inspection of the live repository ruleset on **2026-12-14** confirmed active ruleset `protect-main` (ID `27642567`) targets the default branch and requires pull requests, review-thread resolution, deletion protection and non-fast-forward protection. The same live configuration still has `required_approving_review_count: 0`, `required_status_checks: []` and `require_code_owner_review: false`; strict status-check freshness is enabled but has no required contexts to enforce. No bypass actors are configured. Therefore CI success and an independent approval are **not enforced by the ruleset** at this review time. This is a dated observation, not a guarantee of future configuration; re-inspect before relying on it. Remediation remains open in [Issue #488](https://github.com/Akil-Ibrahim/Pharmaviyum-ERP/issues/488).

Consequently, successful CI and independent review remain mandatory engineering release criteria, but they are not yet enforced by the observed branch ruleset. Track the configuration gap in [Issue #488](https://github.com/Akil-Ibrahim/Pharmaviyum-ERP/issues/488). Do not describe the branch as protected by required CI/approval until the effective ruleset has been updated and verified with a test PR. The ruleset itself is an operator-controlled repository setting and is not changed by this documentation work.

See [Documentation Governance](./DOCUMENTATION_GOVERNANCE.md), [PHI Read Surface Inventory](./security/PHI_READ_SURFACE_INVENTORY.md), [orjson dependency security advisory](./security/ORJSON_SECURITY_ADVISORY.md) and [Production Operations Runbook](./operations/PRODUCTION_OPERATIONS_RUNBOOK.md).

## 7. Environment-specific release paths

### Public Demo

1. Merge only after required checks and reviews pass.
2. A push to `main` automatically triggers `.github/workflows/deploy-fastapi-cloud.yml` after the workflow's CI, environment and runtime gates pass. Use `workflow_dispatch` from `main` only when an explicitly requested manual run is needed.
3. Use only the protected `demo-pharmaviyum-erp` environment and Demo-specific credentials/resources.
4. Confirm the deployed `/version` matches the expected SHA and Demo runtime profile.
5. Verify `/health`, `/ready`, frontend routes, authentication negative paths and protected workflows.
6. Inspect logs and record the outcome. The workflow does not apply Alembic migrations or start separate Celery workers.

Canonical procedure: [FastAPI Cloud Demo deployment](./deployment/FASTAPI_CLOUD.md) and [Demo release runbook](./operations/RELEASE_RUNBOOK.md).

### Pharmacy Edge / Production

Production uses separately approved pharmacy-server procedures and operator-controlled inventory. Public documentation and Ansible playbooks define an automation contract; they do not authorize execution against a live site.

Before a Production release, require the exact approved source revision and immutable artifact identity, site-specific change approval, schema compatibility, dedicated migration credentials, verified backup/restore evidence, smoke tests, telemetry and an explicit rollback plan. Never substitute Demo secrets or run the Demo workflow against Production.

Canonical procedures: [Pharmacy Edge Ansible rollout](./devops/PHARMACY_EDGE_ANSIBLE_ROLLOUT.md), [Production operations runbook](./operations/PRODUCTION_OPERATIONS_RUNBOOK.md) and [Production/Demo infrastructure baseline](./deployment/PRODUCTION_DEMO_INFRASTRUCTURE_BASELINE.md).

## 8. Operational readiness and incident response

A feature is not operationally complete merely because its code merged. Its readiness depends on applicable:

- health and readiness semantics;
- structured, privacy-safe logs and distributed traces;
- service-level indicators and service-level objectives;
- alert ownership and escalation paths;
- backup retention and successful isolated restore drills;
- migration, rollback and data-reconciliation procedures;
- dependency/provider outage behavior and graceful degradation;
- operator runbooks and incident/change records.

For an incident, prioritize safety and data integrity: identify environment and deployed SHA, assess impact, preserve redacted evidence, stop unsafe processing, use the approved mitigation, verify durable business state, and record follow-up actions. Do not improvise destructive database, Redis, checkpoint or patient-data operations.

Canonical procedures: [Incident Runbook](./operations/INCIDENT_RUNBOOK.md), [Production Operations Runbook](./operations/PRODUCTION_OPERATIONS_RUNBOOK.md) and [Release Runbook](./operations/RELEASE_RUNBOOK.md).

## 9. Documentation maintenance
- Use the [engineering document template](./templates/ENGINEERING_DOCUMENT_TEMPLATE.md) for substantial new specifications, audits and guides; remove non-applicable sections and preserve evidence/status distinctions.


- Keep one canonical procedure per operational workflow; link to it instead of copying it.
- Mark each capability as implemented, proposed, planned, historical or not verified.
- Include environment, revision/date, owner, preconditions, verification and recovery boundary in operational records.
- Update English and Russian pairs in the same change; translations must preserve scope, caveats and maturity labels.
- Validate local links and commands against the target branch.
- Keep time-sensitive evidence immutable and dated; add a newer record rather than rewriting history.
- Review this handbook when the repository's release topology, architecture boundaries or engineering gates materially change.

## 10. Canonical references

- [Documentation index](./README.md)
- [Architecture vision](./architecture/pharmaviyum-architecture.en.md)
- [Architecture readiness roadmap](./architecture/architecture-readiness-roadmap.en.md)
- [ADR index](./adr/README.md)
- [Development and testing handbook](./guides/DEVELOPMENT_AND_TESTING.md)
- [Testing guide](./guides/TESTING.md)
- [Engineering requirements traceability](./devops/ENGINEERING_REQUIREMENTS_TRACEABILITY.md)
- [Technology stack and glossary](./technology-stack.md)
