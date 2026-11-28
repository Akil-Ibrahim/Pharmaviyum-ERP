# VERIDARIUM Run API & Evidence Architecture

- **Status:** Proposed architecture; not implemented.
- **Scope:** First safe backend increment for Developer Workspace.
- **Parent product:** Pharmaviyum ERP. VERIDARIUM remains a separate engineering platform; this service must not mutate pharmacy business records.

## 1. Current baseline

The branch already contains:

- `AgenticTestScenario` and `BrowserTestStep` strict Pydantic contracts.
- `validate_scenario_target`, which requires an explicit origin allowlist.
- A side-effect-free LangGraph graph that validates and builds a bounded declarative plan.
- `AgenticTestRunResult` and `StepExecutionResult`, with deterministic verdict derivation.
- A Playwright E2E adapter in the frontend test suite, with CI-attached reports/screenshots/traces.

It does **not** yet contain a FastAPI VERIDARIUM run API, a durable run database model, a queue worker dedicated to browser runs, a persistent evidence registry, or a server-to-runner execution bridge. Existing RAG document object storage and ingestion queue patterns are reusable references, not proof these QA services exist.

## 2. Design principles

1. **Server-owned identity and scope.** Actor, project access, target environment, origin allowlist, quotas and execution policy come from trusted server-side records/configuration—not request JSON or LLM output.
2. **Plan is not execution.** LangGraph planning is deterministic and side-effect-free. A plan cannot assert that a browser action happened or mark a test passed.
3. **Runner is the observation authority.** Only the isolated Playwright runner can report browser observations. Only validated runner output can populate the deterministic result contract.
4. **Fail closed.** Unknown project, environment, origin, scenario version, artifact reference, or permission means reject/deny; never silently fall back to Production or a broader tenant.
5. **Evidence is immutable.** Store artifact metadata and content hashes; retries create new attempt records and never overwrite the original attempt.
6. **No pharmacy data.** Initial runs use synthetic fixtures and dedicated test accounts. No patient, prescription, sale, inventory, or clinical data is permitted.
7. **Human release authority.** AI summaries and proposed findings are advisory. They cannot approve release, waive a failed assertion, or change a deterministic verdict.

## 3. Proposed service boundary

```text
Developer Workspace
       |
       v
FastAPI Run API ---- AuthN + temporary admin-only authorization
       |             project / environment policy lookup
       v
PostgreSQL transaction
  TestRun + RunAttempt + OutboxEvent
       |
       v
Outbox dispatcher -> dedicated QA queue
       |
       v
Isolated Run Worker
  scenario registry -> LangGraph validate/plan
       -> Playwright runner in isolated browser container
       -> evidence collector -> object storage
       |
       v
PostgreSQL result + artifact metadata
       |
       v
Run API -> Developer Workspace -> Human Review
```

The first implementation should reuse the repository's established FastAPI, SQLAlchemy/Alembic, PostgreSQL, Redis/Celery and S3-compatible storage conventions where suitable. It must not reuse the pharmacy ingestion worker's broad permissions or mix QA jobs with Mortarium AI ingestion tasks without an explicit queue policy.

## 4. API contract (proposed)

Prefix: `/api/v1/veridarium`.

| Method | Path | Purpose |
|---|---|---|
| POST | `/runs` | Create a run from a registered scenario/version and approved project/environment |
| GET | `/runs/{run_id}` | Read run status and summary |
| GET | `/runs` | List runs within an authorized project/environment scope |
| POST | `/runs/{run_id}/cancel` | Request cooperative cancellation |
| GET | `/runs/{run_id}/steps` | Read ordered attempt/step outcomes |
| GET | `/runs/{run_id}/evidence` | List authorized evidence metadata |
| GET | `/runs/{run_id}/evidence/{evidence_id}` | Obtain a short-lived download URL after authorization |

The create request should contain only identifiers and bounded options, for example:

- `project_id`
- `scenario_id` and immutable `scenario_version`
- `environment_id`
- optional `requested_ref` (validated commit or build reference)
- optional `idempotency_key`

Do not accept `target_url`, arbitrary browser steps, shell commands, JavaScript, credentials, raw storage keys, or user-supplied allowlists from the caller. The server resolves a registered scenario and environment policy. The existing scenario schema remains an internal validated contract, not an unrestricted public execution DSL.

### Response behavior

- Create: `202 Accepted` with `run_id`, current lifecycle state and status URL.
- Invalid scenario/environment: `422` or a policy-specific `409`; do not enqueue.
- Missing authentication: `401`; insufficient permission or cross-project access: `403` (or a consistent non-enumerating `404` policy).
- Duplicate idempotency key with the same request fingerprint: return the original run; same key with a different fingerprint: `409`.
- Queue unavailable: retain a durable queued/outbox record and retry dispatch; do not report that the run started when it did not.

## 5. Authorization and tenancy

### Current limitation

The current `User` model has `is_superuser`; `User.role` is a derived convenience property, not a persisted role assignment. `PharmacyMembership` proves pharmacy membership but has no QA role or action permissions. The current generic role dependency supports only `admin`.

### Safe rollout

- **Phase 1:** require the canonical active user and temporarily restrict create/cancel and administrative run access to `CurrentSuperuser`. This is a temporary bootstrap restriction, not the final QA RBAC model.
- **Before broader access:** add persisted project membership and action permissions (for example `veridarium.run.create`, `veridarium.run.read`, `veridarium.run.cancel`, `veridarium.evidence.read`, `veridarium.review.write`). Roles are bundles of permissions, not hard-coded UI labels.
- Resolve project and environment authorization on every request and again in the worker before execution. Never trust a client-supplied user, pharmacy, project owner, or tenant identifier.
- Scope every run, attempt, and artifact query through the authorized project. Do not assume pharmacy membership grants access to engineering projects.
- Superuser access must be explicit and auditable; it must not silently bypass project isolation in ordinary query paths.
- The frontend sidebar is presentation only. Hiding Developer navigation is not an authorization control.

## 6. Persistence model (proposed)

Use UUID identifiers and UTC timezone-aware timestamps. Keep structured query fields relational; use JSON only for versioned, bounded snapshots.

### `veridarium_projects`
Project identity, owning organization/tenant (if applicable), display metadata, lifecycle state and timestamps. Project access is represented by a separate membership/permission relation.

### `veridarium_scenarios`
Stable scenario ID, project ID, immutable version, title, schema version, declarative scenario document, expected outcome, enabled flag, created-by and timestamps. Published versions are immutable; edits create a new version.

### `veridarium_environments`
Project ID, environment name, environment class (`local`, `isolated_demo`, `staging`), enabled flag, server-managed base origin, origin allowlist, runner profile, secret references and execution limits. Never store plaintext credentials in scenario JSON or API responses. Production is not an allowed class for the initial service.

### `veridarium_runs`
UUID, project ID, scenario/version, environment ID, requested commit/build reference, requester user ID, idempotency key + request fingerprint, lifecycle state, final verdict, queue/task reference, created/started/finished/cancelled timestamps, policy snapshot version and bounded failure code.

### `veridarium_run_attempts`
UUID, run ID, attempt number, runner image/version, worker lease, start/finish timestamps, attempt state, retry reason and bounded execution metadata. Unique constraint on (run_id, attempt_number). Never overwrite earlier attempts.

### `veridarium_run_steps`
Run attempt ID, step index, action, status, duration, bounded observed summary, normalized error code and evidence references. Enforce unique (attempt_id, step_index). Do not persist full page contents, cookies, authorization headers, request bodies or arbitrary DOM dumps.

### `veridarium_evidence`
UUID, project ID, run/attempt/step references, artifact type, server-generated object key, content type, byte size, SHA-256, capture time, retention deadline, redaction state and uploader/worker identity. Object keys are private implementation details, not client-provided paths.

### `veridarium_reviews`
Run/finding reference, reviewer identity, decision, reason code, bounded comment, created timestamp. Reviews are append-only events; corrections create a subsequent event.

All foreign keys and query paths must preserve project ownership. Use restrictive deletion for referenced runs/evidence; lifecycle deletion is a separate retention operation with an audit trail.

## 7. Run lifecycle and verdicts

Keep orchestration lifecycle separate from the existing final verdict schema.

```text
queued -> validating -> planned -> running -> collecting_evidence -> terminal
terminal = passed | failed | blocked | inconclusive | cancelled
```

- `blocked`: policy, environment, dependency or safety gate prevented execution.
- `failed`: at least one executed deterministic assertion failed.
- `inconclusive`: no failure was proven, but one or more required steps were skipped or evidence was incomplete.
- `passed`: every required step executed and passed with sufficient evidence.
- `cancelled`: cancellation was accepted and the runner stopped safely; it is not a pass.

The existing `derive_run_status` remains the source of the final test verdict. A lifecycle transition must be validated and recorded; terminal runs cannot be silently reopened. A retry creates a new `RunAttempt` under the same logical run only when the retry policy permits it. Preserve first-attempt failures and flakiness.

## 8. Queueing, idempotency and recovery

- Create `TestRun` and an outbox event in one PostgreSQL transaction.
- Dispatch outbox events to a dedicated QA queue; use leases, bounded attempts, exponential backoff and dead-letter handling.
- Worker claims an attempt atomically, verifies project/environment policy again, then executes.
- Use a lease/heartbeat and worker timeout. A stale lease is recovered as an interrupted attempt, not assumed passed.
- Cancellation is cooperative: signal the worker, terminate the isolated browser process after a bounded grace period, and persist the actual terminal state.
- Enforce idempotency at the database boundary with a unique scope such as (project_id, requester_id, idempotency_key); compare request fingerprints.
- Do not enqueue before the database transaction commits. A broker outage must not lose the accepted run.

## 9. Playwright isolation and execution policy

The worker must launch a disposable browser container/process with:

- no host Docker socket, host filesystem mounts, or application database credentials;
- outbound network restricted to the exact configured test origin and required test dependencies;
- DNS/IP validation and redirect re-validation to block SSRF, private-network access and origin escape;
- non-root execution, read-only base filesystem, bounded writable temp/artifact volume and CPU/memory/time limits;
- fresh browser context per attempt; no shared cookies, local storage, browser profile or credentials;
- synthetic fixtures only; no Production, patient, prescription, pharmacy transaction or live POS write access;
- a small action registry; no arbitrary code, shell, browser extension, downloads or cross-origin navigation;
- bounded step count, total duration, retries, request/response capture and artifact sizes.

The configured origin is not sufficient by itself: resolve and validate DNS/IP at connection time, block loopback/private/link-local/metadata endpoints unless a narrowly controlled local test profile explicitly allows them, and re-check redirects. Never expose a general-purpose URL fetch proxy.

## 10. Evidence and storage

Store bytes in private S3-compatible object storage; store metadata and relationships in PostgreSQL. Follow the existing object-storage adapter's tenant-key validation pattern, but use a distinct VERIDARIUM namespace, for example `veridarium/{project_uuid}/{run_uuid}/{attempt_uuid}/{evidence_uuid}`.

- Allow only registered artifact types (for example JSON result, screenshot, Playwright trace, sanitized console/network summary).
- Enforce per-file and per-run size limits, MIME/type validation, SHA-256 verification and retention policy.
- Strip credentials, cookies, authorization headers, query secrets, personal data and sensitive request/response bodies before upload.
- Never accept arbitrary object keys from the browser/client; never return permanent bucket URLs.
- Authorize metadata lookup and object download separately; issue short-lived signed URLs only after checking project access.
- Record hash, byte size, capture time, producer/version and redaction status. Hash proves integrity, not truth or test correctness.
- Preserve evidence for failed and inconclusive runs; cleanup must respect retention/legal hold and produce an audit event.

## 11. Observability and privacy

Use bounded OpenTelemetry spans for API acceptance, queue wait, planning, runner startup, each step, artifact upload and finalization. Metrics may include queue depth, duration, state counts, retry count and artifact bytes. Do not use user, project, run, pharmacy, patient, raw URL, scenario title or artifact key as Prometheus labels.

Logs and traces must not contain secrets, browser storage, authorization headers, patient/clinical content, full prompts, page HTML or raw request payloads. Use opaque correlation IDs and bounded error codes. Record the commit, runner image digest, scenario version, policy version and environment ID in the run record.

## 12. Human review

Human review is a separate append-only decision record. A reviewer may confirm/reject a proposed finding, adjust its severity with a reason, or mark evidence insufficient. A review cannot mutate the deterministic run verdict. Release approval remains outside the agent and requires the repository's release controls.

## 13. Implementation sequence and acceptance gates

1. **Contract & threat model:** approve API schema, project/environment ownership, role bootstrap, SSRF model and data classification.
2. **Persistence:** Alembic migration, project/scenario/environment/run/attempt/step/evidence/review models, constraints and tenant/project isolation tests.
3. **Read-only API:** authenticated scoped list/detail/steps/evidence metadata; verify cross-project 403/404 and no enumeration.
4. **Create API + outbox:** idempotent run creation and durable dispatch; test broker outage, duplicate request and worker crash.
5. **Isolated runner:** disposable Playwright worker, strict network egress, scenario registry, time/size budgets and synthetic fixtures.
6. **Evidence lifecycle:** private upload, hash verification, redaction, authorized short-lived download, retention cleanup and audit.
7. **Frontend integration:** replace static status with real API states; show attempt history, evidence completeness, blocked/inconclusive states and review decisions.
8. **Operational validation:** security tests, integration tests, CI artifacts, staging smoke test, recovery/cancellation drills and measured resource limits.

Release gate: no production execution, no real pharmacy/patient data, no public arbitrary-run endpoint, no unscoped artifact access, and no claim of operational readiness until every relevant gate has measured evidence.

## 14. Explicit non-claims

This document is a proposed design, not evidence that Run API, QA RBAC, queue worker, persistent evidence, isolated runner service, or human-review workflow has been implemented. Existing LangGraph planning and deterministic result schemas remain the only backend foundation described as implemented.

## 15. Execution acceptance

The implementation sequence and mandatory positive/negative tests are defined in the [VERIDARIUM Execution Acceptance Matrix](./VERIDARIUM_EXECUTION_ACCEPTANCE_MATRIX.md). Treat each gate as a release blocker, not as an optional checklist. In particular, do not connect the API to a general-purpose browser worker until project authorization, durable dispatch, runner egress isolation and evidence redaction have passed their tests.
