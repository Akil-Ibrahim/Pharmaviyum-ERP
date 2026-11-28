# VERIDARIUM Execution Acceptance Matrix

- **Status:** Engineering acceptance contract; the Run API and isolated execution service are not yet implemented.
- **Parent product:** Pharmaviyum ERP.
- **Platform:** VERIDARIUM — Engineering the Flow of Quality.
- **Related design:** [Run API & Evidence Architecture](./VERIDARIUM_RUN_API_ARCHITECTURE.md).

## 1. Purpose and release rule

This matrix converts the proposed VERIDARIUM architecture into testable release gates. A milestone is complete only when its positive and negative tests pass, evidence is retained, and the result is reviewed. A working UI, successful LangGraph plan, HTTP 202 response, or green CI job alone is not proof of an executed or passed browser test.

The first release is restricted to isolated non-production environments and synthetic data. Production pharmacy systems, patient records, prescriptions, sales, inventory mutations, live POS and clinical data are out of scope.

## 2. Current baseline versus target

| Capability | Current repository baseline | Required before operational claim |
|---|---|---|
| Scenario contracts | Strict Pydantic scenario and browser-step contracts exist | Versioned server-owned scenario registry |
| Planning | Side-effect-free LangGraph validation/planning exists | Persisted plan snapshot and policy version |
| Verdict | Deterministic result derivation exists | Runner output validation and persisted verdict |
| Browser execution | Playwright E2E runs in CI | Dedicated disposable runner with server-side dispatch |
| Run API/history | Not implemented | Authenticated API and durable PostgreSQL run/attempt/step records |
| Queue/recovery | Dedicated VERIDARIUM queue/worker not implemented | Transactional outbox, leases, retries, cancellation and recovery |
| Evidence registry | CI artifacts exist; durable VERIDARIUM evidence registry does not | Private object storage, metadata, hash, redaction and retention |
| QA authorization | Dedicated project QA RBAC not implemented | Project-scoped server-side permissions; temporary superuser bootstrap only |
| Human review | Not implemented as a persistent workflow | Append-only review decisions, separate from test verdict |
| Observability | No complete run-service telemetry path | Bounded OpenTelemetry traces, metrics, redacted logs and audit events |

## 3. Release gates

### Gate 0 — Contract and threat model

- Freeze API schemas, lifecycle states, verdict semantics, scenario versioning and environment classes.
- Define project ownership, actor identity, permissions and the temporary CurrentSuperuser bootstrap boundary.
- Threat-model SSRF, DNS rebinding, redirects, cross-project access, artifact disclosure, worker compromise, replay and resource exhaustion.
- Define synthetic fixtures and prohibited data classes.

**Acceptance:** reviewed contracts and threat model; tests cover unknown project, scenario, environment, origin and permission; all unknown policy inputs fail closed.

### Gate 1 — Persistence and read-only API

- Add project, scenario version, environment, run, attempt, step, evidence metadata and review persistence models with migrations and constraints.
- Implement authenticated, project-scoped list/detail/steps/evidence-metadata reads.
- Authorize every resource lookup at the server; do not rely on sidebar visibility or client-supplied tenant IDs.

**Acceptance:** cross-project reads return the chosen non-enumerating denial response; guessed UUIDs reveal no resource existence; ownership constraints prevent mismatched run/attempt/evidence links; migration upgrade and downgrade behavior is tested.

### Gate 2 — Run creation and durable dispatch

- Create run and outbox event in one database transaction.
- Enforce idempotency scoped to project and requester, including request-fingerprint comparison.
- Dispatch only after commit; use bounded retries, leases, heartbeat and dead-letter handling.
- Treat broker outage as queued work, not as successful execution.

**Acceptance:** duplicate identical requests return the same logical run; key reuse with a different payload returns conflict; process crash before/after commit does not lose or duplicate an accepted run; stale leases become interrupted/inconclusive, never PASS.

### Gate 3 — Isolated Playwright runner

- Resolve scenario and environment from server-owned records.
- Use a disposable non-root browser container/process, fresh browser context per attempt, read-only base filesystem and bounded writable artifact volume.
- Deny host Docker socket, host filesystem, application database credentials and unrestricted shell/code execution.
- Enforce exact origin allowlists, egress restrictions, action count, duration, CPU, memory and artifact budgets.

**Acceptance:** tests prove denial of loopback, private, link-local and cloud metadata destinations; IPv4 and IPv6 variants; DNS rebinding; redirect/origin escape; unauthorized ports; arbitrary downloads and unregistered actions. Network policy is enforced at the runner/container boundary, not only by URL string validation.

### Gate 4 — Deterministic results and evidence

- Validate runner messages against strict result contracts.
- Derive PASS/FAIL/BLOCKED/INCONCLUSIVE/CANCELLED from deterministic execution facts and evidence completeness.
- Store immutable attempt records and server-generated evidence keys in private object storage.
- Verify MIME/type, byte limits, SHA-256, redaction state, retention and authorized short-lived downloads.

**Acceptance:** the LLM cannot set or override a verdict; missing required evidence cannot produce PASS; retries do not overwrite prior attempts; altered artifacts fail hash verification; unauthorized users cannot list or download artifacts; secrets and sensitive payloads are redacted before persistence.

### Gate 5 — Human review and Developer Workspace

- Persist review as append-only events with reviewer identity, decision and reason.
- Keep review decisions separate from the deterministic run verdict.
- Render actual server lifecycle, attempt history, evidence completeness and review state in the UI.

**Acceptance:** review cannot rewrite run results; every review is attributable and auditable; stale or partial API data is not presented as a completed PASS.

### Gate 6 — Operational readiness

- Add bounded OpenTelemetry spans for API acceptance, queue wait, planning, runner startup, steps, evidence upload and finalization.
- Add operational metrics for queue depth/age, run duration, worker saturation, retries, failure classes and artifact bytes.
- Add redacted structured logs, retention controls, backup/restore and cancellation/recovery drills.

**Acceptance:** dashboards and alerts use no patient, pharmacy, user, project, run, raw URL, scenario title or artifact key as high-cardinality metric labels; logs/traces contain no credentials, cookies, prompts, page HTML or clinical content; resource limits are measured on the actual runner profile.

## 4. Minimum adversarial test suite

| Area | Required negative test |
|---|---|
| Authentication | Missing, expired, disabled or revoked actor |
| Authorization | Cross-project run, step, evidence and review access |
| Input boundary | Caller supplies target URL, arbitrary steps, shell, JS, credentials or storage key |
| Idempotency | Same key with altered request fingerprint |
| Queue durability | Broker outage, dispatcher crash, duplicate delivery, worker crash and expired lease |
| SSRF | Private/loopback/link-local/metadata IP, IPv6, DNS rebinding and redirect escape |
| Runner isolation | Attempt to access host socket, host files, environment secrets or unrelated services |
| Resource control | Excessive steps, long-running action, oversized artifact and retry exhaustion |
| Verdict integrity | LLM proposes PASS despite failed assertion or missing evidence |
| Evidence security | MIME spoofing, hash mismatch, unauthorized download and secret leakage |
| Privacy | Synthetic-only enforcement and redaction of sensitive content |
| Recovery | Cooperative cancellation, forced worker termination and retry without attempt overwrite |

## 5. Required lifecycle semantics

- queued, validating, planned, running and collecting_evidence describe orchestration progress.
- Terminal verdicts are passed, failed, blocked, inconclusive and cancelled.
- passed requires every mandatory deterministic assertion and evidence requirement to pass.
- failed requires a failed deterministic assertion.
- blocked means a policy or prerequisite prevented safe execution.
- inconclusive means the run cannot support a defensible pass/fail conclusion.
- cancelled is never a success verdict.
- Human review may confirm or challenge a finding but cannot rewrite the immutable execution verdict.

## 6. Implementation order

1. Freeze schemas, permission boundary, threat model and test fixtures.
2. Implement persistence and read-only project-scoped API.
3. Implement run creation, transactional outbox and idempotent dispatch.
4. Implement isolated Playwright runner and egress enforcement.
5. Implement evidence lifecycle, redaction, hash verification and retention.
6. Implement append-only human review and frontend integration.
7. Complete adversarial, recovery, load and operational acceptance in staging.

Do not enable Production execution as part of this first implementation. A later Production-capable profile requires a separate threat model, approved synthetic-safe test strategy, explicit pharmacy authorization, data-protection review and a separate release decision.

## 7. Non-claims

This matrix is a target acceptance contract. It does not claim that the Run API, durable queue, isolated runner service, evidence registry, QA RBAC or human-review workflow currently exist. Current implementation status must be re-audited against the repository before each milestone is marked complete.
