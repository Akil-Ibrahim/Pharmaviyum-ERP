# VERIDARIUM API Contract (Proposed)

**Status:** Proposed contract; not implemented  
**Owner:** ESSENTYS / VERIDARIUM  
**API base:** `/api/v1/essentys/veridarium`  
**Purpose:** Accept attributable development, QA, and installation-validation evidence and expose a read-only quality feedback surface.

This contract defines the first integration boundary. It does not authorize VERIDARIUM to execute tests, connect to pharmacy hosts, run shell commands, or deploy releases.

## 1. Design rules

1. **Evidence is authoritative; summaries are derived.** Persist source identity and normalized check outcomes. Calculate dashboard counts from persisted records.
2. **Three separate workflows.** Development feedback, QA test runs, and installation validations retain distinct resource types, metrics, filters, and policy rules while sharing provenance and evidence conventions.
3. **Idempotent ingestion.** Producers send an `Idempotency-Key`; retrying the same request must not create duplicate records.
4. **Immutable provenance.** A run is bound to commit/release, artifact digest, environment, source execution, and schema version. Corrections arrive as a new event/revision, never silent mutation of an evaluated record.
5. **No implicit success.** Missing, stale, invalid, or unevaluable required evidence evaluates to `BLOCKED`.
6. **Least privilege.** Ingestion identities are machine principals with narrow scopes. Human read/review access uses ESSENTYS identity and server-side authorization.
7. **No arbitrary URLs or commands.** Evidence is represented by provider + opaque artifact reference. The server resolves links through configured integrations; it must not fetch caller-supplied URLs.
8. **No secrets in evidence.** Producers must redact credentials, tokens, patient data, and pharmacy-sensitive data before submission. The API validates size and schema but cannot guarantee semantic redaction.

## 2. Resource model

### Common identifiers

- `run_id`: VERIDARIUM-generated UUID for a stored execution record.
- `source_system`: stable producer name, e.g. `github-actions`, `gitlab-ci`, `essentys-ansible`.
- `source_execution_id`: immutable identifier in the source system.
- `release_ref`: human-readable release/version label.
- `commit_sha`: full source commit SHA where applicable.
- `artifact_digest`: immutable artifact identity, preferably `sha256:<hex>`.
- `environment`: controlled value such as `development`, `staging`, or `production`.
- `occurred_at`: producer event time in RFC 3339 UTC.
- `received_at`: server-assigned receipt time; clients cannot set it.

### Check outcome

Each check has:
- `check_id`: stable identifier within the producer's suite/profile.
- `name`: concise human-readable name.
- `status`: `passed`, `failed`, `skipped`, or `error`.
- `required`: whether the policy requires this check.
- `duration_ms`: optional non-negative duration.
- `message`: short sanitized diagnostic, bounded in length.
- `evidence_refs`: optional list of opaque artifact references.

Check status is not the overall quality verdict. The policy evaluator derives the verdict.

### Evidence reference

- `provider`: configured integration identifier (for example `github-actions` or `approved-object-store`).
- `artifact_id`: opaque identifier/path within that provider, not a free-form URL.
- `media_type`: optional MIME type.
- `sha256`: optional checksum.
- `label`: short display label.

Do not accept credentials, signed URLs, arbitrary URLs, or raw binary blobs in these API requests. Apply provider-side access checks when an authorized user opens evidence.

## 3. Ingestion endpoints

### 3.1 Submit development feedback

`POST /development-feedback`

**Caller:** approved source-control/CI machine identity with `veridarium:ingest:development` scope.

This endpoint records feedback emitted by existing repository and CI workflows. It does not receive source code or trigger builds, reviews, or tests.

Example request:

```json
{
  "schema_version": 1,
  "source_system": "github-actions",
  "source_execution_id": "workflow-run-123456",
  "repository": "Akil-Ibrahim/Pharmaviyum-ERP",
  "pull_request_ref": "pull/123",
  "commit_sha": "0123456789abcdef0123456789abcdef01234567",
  "release_ref": "2.4.0-rc.3",
  "artifact_digest": "sha256:aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa",
  "environment": "development",
  "occurred_at": "2027-01-01T10:15:00Z",
  "checks": [
    {
      "check_id": "quality.typecheck",
      "name": "Frontend type check",
      "status": "passed",
      "required": true,
      "message": "Type check completed"
    },
    {
      "check_id": "quality.lint",
      "name": "Lint",
      "status": "failed",
      "required": true,
      "message": "Lint job failed; see source evidence"
    }
  ],
  "evidence_refs": [
    {
      "provider": "github-actions",
      "artifact_id": "runs/123456",
      "label": "CI workflow run"
    }
  ]
}
```

The response uses the common `202 Accepted` ingestion envelope. The producer identity must be authorized for the repository/project scope it submits.

### 3.2 Submit a QA test run

`POST /test-runs`

**Caller:** approved CI/CD machine identity with `veridarium:ingest:qa` scope.

Required headers:
- `Authorization: Bearer <short-lived-workload-token>`
- `Idempotency-Key: <unique-key>`
- `Content-Type: application/json`

Example request:

```json
{
  "schema_version": 1,
  "source_system": "github-actions",
  "source_execution_id": "workflow-run-123456",
  "suite": "pharmaviyum-regression",
  "release_ref": "2.4.0-rc.3",
  "commit_sha": "0123456789abcdef0123456789abcdef01234567",
  "artifact_digest": "sha256:aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa",
  "environment": "staging",
  "occurred_at": "2027-01-01T10:15:00Z",
  "started_at": "2027-01-01T10:10:00Z",
  "finished_at": "2027-01-01T10:15:00Z",
  "executor": "pytest",
  "checks": [
    {
      "check_id": "api.auth.login",
      "name": "Authentication API",
      "status": "passed",
      "required": true,
      "duration_ms": 820,
      "message": "Required assertions passed",
      "evidence_refs": [
        {
          "provider": "github-actions",
          "artifact_id": "artifacts/123456/junit.xml",
          "media_type": "application/xml",
          "label": "JUnit report"
        }
      ]
    }
  ],
  "source_link_ref": {
    "provider": "github-actions",
    "artifact_id": "runs/123456"
  }
}
```

Response `202 Accepted`:

```json
{
  "run_id": "6b3b4f1e-7f34-4b7f-8b37-2fdd8e8b8a11",
  "ingestion_status": "accepted",
  "duplicate": false,
  "received_at": "2027-01-01T10:15:03Z"
}
```

The initial response confirms durable acceptance only; it is not a PASS verdict. The server evaluates policy asynchronously or as a separate deterministic step.

### 3.3 Submit installation validation

`POST /installation-validations`

**Caller:** ESSENTYS orchestration / protected validation runner identity with `veridarium:ingest:installation` scope.

This endpoint records checks already executed by the approved ESSENTYS/Ansible workflow or its protected runner. VERIDARIUM does not initiate host commands.

Example request:

```json
{
  "schema_version": 1,
  "source_system": "essentys-ansible",
  "source_execution_id": "operation-01JGF8Q4",
  "pharmacy_id": 42,
  "target_ref": "pharmacy-server-01",
  "profile": "pharmacy-server",
  "profile_revision": "3",
  "release_ref": "2.4.0",
  "commit_sha": "0123456789abcdef0123456789abcdef01234567",
  "artifact_digest": "sha256:aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa",
  "playbook_revision": "git:abcdef0123456789",
  "environment": "production",
  "occurred_at": "2027-01-01T11:00:00Z",
  "checks": [
    {
      "check_id": "service.api.active",
      "name": "ERP API service active",
      "status": "passed",
      "required": true,
      "message": "Service manager reports active"
    },
    {
      "check_id": "database.connectivity",
      "name": "Database connectivity",
      "status": "passed",
      "required": true,
      "message": "Approved readiness probe succeeded"
    },
    {
      "check_id": "database.migrations",
      "name": "Database migrations",
      "status": "passed",
      "required": true,
      "message": "Expected migration revision is present"
    }
  ],
  "evidence_refs": [
    {
      "provider": "essentys-operations",
      "artifact_id": "operations/operation-01JGF8Q4/validation.json",
      "media_type": "application/json",
      "label": "Sanitized validation report"
    }
  ]
}
```

Response follows the same `202 Accepted` envelope as QA ingestion.

The pharmacy/target scope must be derived from the authenticated ESSENTYS operation or checked against its authoritative record. Never trust a caller-supplied `pharmacy_id` or `target_ref` without authorization and scope validation.

### 3.4 Idempotency and conflict behavior

- Same authenticated producer + same idempotency key + same canonical payload: return the original `run_id` with `duplicate: true`.
- Same key with different payload: `409 Conflict`.
- Reuse of a source execution ID with a different immutable release/artifact identity: `409 Conflict` unless a separately specified revision protocol is introduced.
- Validation errors: `422 Unprocessable Entity`.
- Missing/invalid workload identity: `401 Unauthorized`.
- Valid identity without required ingestion scope or target scope: `403 Forbidden`.
- Temporary persistence or dependency failure: `503 Service Unavailable`; producers retry with the same idempotency key and bounded backoff.

## 4. Read endpoints for Dashboard

All read endpoints require an authenticated ESSENTYS user and server-side permission checks.

### 4.1 Overview

`GET /overview?from=<RFC3339>&to=<RFC3339>&pharmacy_id=<id>`

Returns separate development, QA, and installation aggregates; do not combine workflow outcomes into one pass rate.

```json
{
  "period": {
    "from": "2027-01-01T00:00:00Z",
    "to": "2027-01-02T00:00:00Z"
  },
  "development": {\n    "total": 18,\n    "pass": 15,\n    "fail": 2,\n    "blocked": 1\n  },\n  "qa": {
    "total": 24,
    "pass": 20,
    "fail": 2,
    "blocked": 2
  },
  "installation": {
    "total": 8,
    "pass": 6,
    "fail": 1,
    "blocked": 1
  },
  "attention_required": 3
}
```

Counts are examples only. The API must derive them from persisted records and apply the caller's authorized scope.

### 4.2 List development feedback\n\n`GET /development-feedback?status=FAIL&repository=Akil-Ibrahim/Pharmaviyum-ERP&limit=50&cursor=<opaque>`\n\nReturns permission-scoped feedback records with repository, PR/commit/build context, check outcomes, derived verdict, source execution, and evidence references.\n\n### 4.4 Get development feedback details\n\n`GET /development-feedback/{feedback_id}`\n\nReturns the immutable source context, normalized check outcomes, applicable policy version, derived verdict, and access-controlled evidence references.\n\n### 4.3 List QA runs

`GET /test-runs?status=FAIL&release_ref=2.4.0-rc.3&limit=50&cursor=<opaque>`

Returns a cursor-paginated list with stable identifiers, source execution, release/commit/artifact identity, environment, evaluated verdict, and timestamps. Enforce a bounded page size (maximum 100).

### 4.5 Get QA run details

`GET /test-runs/{run_id}`

Returns normalized checks, policy version and verdict, plus access-controlled evidence references. Never inline unbounded logs or binary artifacts.

### 4.6 List installation validations

`GET /installation-validations?pharmacy_id=42&target_ref=pharmacy-server-01&status=BLOCKED&limit=50&cursor=<opaque>`

Returns only records within the caller's authorized pharmacy/site scope.

### 4.7 Get installation validation details

`GET /installation-validations/{validation_id}`

Returns deployment operation reference, target profile/revision, release/artifact identity, playbook revision, individual check outcomes, evaluated verdict, and evidence references. Do not expose host credentials, raw secrets, private keys, or unrestricted infrastructure details.

### 4.8 Read release quality verdict

`GET /release-verdicts/{release_ref}?artifact_digest=sha256:<hex>&environment=staging`

Returns the latest applicable verdict for the exact release, artifact digest, environment, and policy version. A verdict for one digest or environment must never be reused for another.

## 5. Verdict semantics

The evaluator returns exactly one of:

- `PASS`: all required checks have valid, fresh results and satisfy the applicable versioned policy.
- `FAIL`: at least one required check completed and failed the policy.
- `BLOCKED`: required evidence is missing, stale, malformed, unauthenticated, or cannot be evaluated.
- `WAIVED`: an authorized human approved a scoped, reasoned, time-limited exception. Preserve the underlying failure/blocked state and expose the waiver separately; never rewrite the underlying checks as passed.

Recommended precedence for the displayed overall result: `FAIL` > `BLOCKED` > `WAIVED` > `PASS`, with waiver metadata always visible. Policy version and evaluation timestamp are mandatory.

## 6. Security and operational requirements

- Use short-lived workload identity (OIDC federation from CI where supported, or a managed service credential with rotation); do not create long-lived shared tokens in source control.
- Separate development, QA, and installation ingestion scopes. Restrict installation ingestion to the ESSENTYS service identity and authorized target scope; restrict development ingestion to approved repository/project identities.
- Apply request-size limits, schema validation, rate limits, and bounded string/array lengths.
- Enforce pharmacy/site/environment authorization on every read and write. Never rely on frontend filtering.
- Redact secrets before ingestion; sanitize rendered Markdown/HTML and log output.
- Do not fetch arbitrary evidence URLs (SSRF protection); resolve opaque provider references through allowlisted integrations.
- Record producer identity, request correlation ID, idempotency key hash, source execution ID, policy version, and verdict evaluation in audit records. Do not log bearer tokens or raw secrets.
- Use retention and deletion rules appropriate to audit, pharmacy data, and applicable legal requirements.
- Return `Cache-Control: no-store` for sensitive operational responses.

## 7. Implementation sequence

1. Add Pydantic request/response schemas and contract tests; no database writes yet.
2. Add persistence models and Alembic migration for development feedback, QA runs, installation validations, check outcomes, evidence references, and idempotency records.
3. Implement scoped machine authentication and idempotent ingestion.
4. Implement read-only, permission-scoped Dashboard endpoints.
5. Add deterministic policy evaluation and reproducibility tests.
6. Connect one CI workflow, then ESSENTYS/Ansible post-deployment validation.
7. Add UI after API contracts and authorization tests are stable.

## 8. Explicit non-goals

- No direct SSH or shell execution.
- No deployment endpoint in VERIDARIUM.
- No credentials or secrets stored in test-run payloads.
- No arbitrary artifact URL fetch.
- No AI-generated verdicts.
- No requirement to install VERIDARIUM on pharmacy hosts.
- No second database or replacement CI/test management system without a documented need.
