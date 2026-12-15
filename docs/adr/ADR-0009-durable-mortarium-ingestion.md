# ADR-0009: Durable, Idempotent Mortarium Document Ingestion

- **Status:** Proposed
- **Date:** 2026-12-15
- **Owners:** Pharmaviyum backend and Mortarium AI
- **Scope:** Mortarium document ingestion jobs, source-object lifecycle, Celery dispatch, and pgvector persistence

## Context

The current API authorizes a pharmacy before dispatch, uploads file content to Object Storage for file uploads, creates job progress in Redis, and then dispatches a Celery task. URL ingestion similarly creates Redis state before dispatch. The active worker loads, preprocesses, chunks, embeds and persists content, then deletes an object-backed source and finally writes the Redis `completed` status.

The inspected implementation has these properties:

- Redis is the only job-status store used by the current API. Its tracker defaults to a 24-hour TTL.
- PostgreSQL stores RAG chunks in Alembic-managed `document_chunks`; the current uniqueness constraint is `(document_id, chunk_index)`.
- `Document` and `Chunk` schemas generate UUIDs by default. Reprocessing the same logical source can therefore generate a new document identity and bypass the chunk uniqueness constraint.
- `PgVectorStore.upsert()` opens its own session and commits internally. It cannot currently participate in a transaction that also updates a durable job row.
- Celery dispatch is performed separately from the Redis job creation. A process failure between those operations can leave an orphaned job or source object.
- A Redis completion-write failure after vector persistence can cause Celery retry even though the durable content write succeeded. Deleting the source before durable completion also removes the worker's recovery input.
- The job-status endpoint currently looks up a Redis key by job ID; the durable design must retain pharmacy ownership and enforce it on reads.

These are source-level observations, not a claim that a production incident has occurred.

## Decision

Adopt PostgreSQL as the authoritative store for ingestion intent, lifecycle and terminal outcome. Treat Redis as a rebuildable, short-lived progress projection. Use a transactional outbox for reliable dispatch intent and stable tenant-scoped identities for replay-safe persistence.

This ADR defines the target contract; it does not authorize an immediate runtime or schema change.

### 1. Durable job record

Introduce an Alembic-managed `ingestion_jobs` table, owned by the Mortarium ingestion application boundary. At minimum, the record should contain:

- `id`: server-generated UUID primary key;
- `pharmacy_id`: required pharmacy scope, never taken as trusted authorization merely because it appears in a task payload;
- `idempotency_key`: caller/request identity, unique within a pharmacy;
- `source_kind`: uploaded object or remote URL;
- `source_locator`: private object key or suitably redacted URL; never persist URL credentials or query secrets;
- `source_sha256`: content fingerprint when bytes are available, distinct from the request idempotency key;
- `document_id`: stable UUID allocated once for the logical document version;
- `status`, `stage`, `attempt_count`, `last_error_code`;
- `created_at`, `updated_at`, `started_at`, `completed_at`;
- bounded operational metadata that excludes PHI and raw clinical content.

Required constraints and indexes:

- unique `(pharmacy_id, idempotency_key)`;
- index `(pharmacy_id, created_at)` and `(status, updated_at)` for scoped listing and recovery;
- foreign-key or equivalent ownership constraints only where the existing pharmacy schema supports a stable FK without coupling to optional/legacy models.

A content hash is not a replacement for request idempotency: two intentional uploads may have identical bytes but represent separate versions. Deduplication policy must be explicit and separate from request replay handling.

### 2. Durable state machine

Use a documented, validated transition graph. Candidate states:

`accepted → queued → processing → persisted → completed`

with `retryable_failed` and `terminal_failed` branches, plus an explicit `cancelled` state only if cancellation semantics are implemented.

- State transitions use conditional SQL updates or row locking so stale workers cannot overwrite a newer attempt.
- Each worker claim increments an attempt counter and records a lease/heartbeat or equivalent stale-worker recovery marker.
- A retry may resume/replay only from a state whose invariants make it safe.
- A job is not `completed` merely because embeddings were generated or a Redis update succeeded.
- Error fields store bounded, sanitized codes/messages; never persist credentials, patient content, prompts, or raw provider payloads.

The exact lease duration, retry classification and terminal-state policy must be selected from measured worker/provider timeouts before implementation.

### 3. Transactional outbox for queue dispatch

Create an `ingestion_outbox` record in the same PostgreSQL transaction that accepts the job. A dispatcher publishes pending outbox entries to Celery and marks them delivered with a stable event ID.

- The outbox guarantees durable dispatch intent, not exactly-once broker delivery.
- Celery delivery remains at-least-once; worker idempotency is mandatory.
- Dispatcher crashes after publish but before marking delivered may publish again; the stable job ID and worker claim protocol must make this safe.
- For uploaded files, write the object first, then transactionally insert the job and outbox event. If the DB transaction fails, attempt bounded orphan cleanup and retain an operational reconciliation path.
- Do not hold a database transaction open while uploading or downloading large objects, calling embedding providers, or waiting on Celery.

### 4. Stable document and chunk identity

Allocate `document_id` once and persist it on the job before dispatch. All retries of that logical job reuse it.

Chunk IDs must also remain stable across retries, either by deterministic derivation from `document_id` plus chunk index/version, or by persisting the chunk manifest before writes. The chosen method must be collision-safe and tested. Preserve the current `(document_id, chunk_index)` constraint unless a reviewed schema change proves it insufficient.

A new intentional document version receives a new stable `document_id`; a retry of the same version does not.

### 5. Atomic vector persistence and durable completion

Refactor the vector-store write boundary so the application use case can supply a caller-owned `AsyncSession`/transaction. Remove hidden commit ownership from the lower-level persistence adapter.

The target commit unit is:

1. upsert all chunks for the stable document identity;
2. record the document/version as persisted or active according to the approved versioning model;
3. transition the durable job to `completed`;
4. commit once.

If version activation cannot safely share that transaction, use an explicit staged activation protocol with a recoverable previous active version and reconciliation. Do not archive the previous active version irreversibly before the replacement is ready.

Redis projection updates happen after the durable commit and are best-effort. Redis unavailability must not cause a successfully committed job to be retried as if vector persistence had failed. A reconciler can rebuild Redis status from PostgreSQL.

### 6. Source-object lifecycle

The source object is the recovery input and must remain available until the durable job reaches a terminal state and the retention policy permits deletion.

- Do not delete the source on the basis of vector commit alone if job completion/version activation is not durable.
- Source deletion should be a separate idempotent cleanup action recorded durably (for example, `source_cleanup_pending` / `source_deleted_at`).
- Failed cleanup must not reverse a completed ingestion job.
- Apply retention and deletion rules appropriate to pharmacy documents and patient data; do not assume all source documents have the same retention class.

### 7. Tenant authorization and status reads

The API remains responsible for authorizing pharmacy membership before accepting a job. The worker validates the persisted job's pharmacy scope and object-key namespace; task payload fields alone are not authorization.

Job status/list queries must be pharmacy-scoped for ordinary users and explicitly platform-scoped only for authorized superuser operations. A random or guessed job UUID must not reveal another pharmacy's job metadata.

### 8. Redis projection

Redis may contain current stage, percentage, short-lived counters and polling-friendly summaries. PostgreSQL remains authoritative for job identity, state transitions, attempts, ownership, dispatch intent and terminal outcome.

- Redis keys are derived from durable job IDs.
- Projection writes are idempotent and recoverable.
- Expiry or total Redis loss must not lose jobs or cause completed vector writes to replay.
- Batch counters should be rebuildable from durable child-job outcomes, not only Redis Lua counters.

## Alternatives considered

1. **Keep Redis as the only job store.** Rejected: TTL/eviction/outage can erase intent and terminal outcomes; Redis cannot atomically commit with PostgreSQL chunks.
2. **Add only an `ingestion_jobs` table and keep direct Celery dispatch.** Rejected as the complete design: a crash between DB commit and broker publish can strand accepted jobs. An outbox closes this gap.
3. **Use Celery result backend as the durable ledger.** Rejected: task execution state is not the domain-owned, pharmacy-scoped source-of-truth contract and does not atomically cover vector writes/version activation.
4. **Use content hash alone as the idempotency key.** Rejected: identical bytes can be intentionally ingested as distinct versions, and URL sources may not have a stable content hash at request acceptance.

## Security and data implications

- Every job, source object, chunk and status read remains bound to an authorized pharmacy.
- Do not add patient identifiers or PHI to Redis keys, metrics labels, Celery task names, outbox payloads or logs.
- Store only the minimum source locator and operational metadata needed for recovery.
- Remote URL ingestion requires the existing URL safety/SSRF controls to be reviewed as part of implementation; this ADR does not approve arbitrary outbound fetching.
- Define retention, deletion, backup and restore behavior for job rows, source objects and associated chunks before production rollout.

## Migration and rollout plan

1. Add contract tests and failure-injection tests without changing runtime behavior.
2. Add the additive PostgreSQL job/outbox schema and model; keep existing Redis reads/writes temporarily.
3. Implement durable job creation and outbox dispatch behind a feature flag or staged route/worker compatibility boundary.
4. Refactor vector-store transaction ownership and stable identity propagation.
5. Add source cleanup state, Redis projection/reconciliation and pharmacy-scoped status reads.
6. Backfill only where historical Redis jobs or source objects can be safely correlated; do not invent missing ownership or outcomes.
7. Enable by environment in a controlled rollout; monitor duplicate chunks, stale leases, outbox age, retries and cleanup backlog.
8. Remove Redis-authoritative behavior only after compatibility and recovery evidence is complete.

No migration, worker refactor, production action or data deletion is part of this ADR commit.

## Required validation

Add deterministic tests for:

- duplicate API request with the same pharmacy/idempotency key returns the same job;
- same idempotency key across different pharmacies does not collide;
- outbox dispatcher crash before publish, after publish, and before delivered marking;
- duplicate Celery delivery and concurrent worker claims;
- retry after chunk persistence preserves document/chunk identities and row count;
- chunk upsert and durable job completion commit or roll back together;
- embedding/provider failure leaves the previous active document version retrievable;
- Redis completion update failure after DB commit does not re-run completed persistence;
- Redis expiry/flush followed by projection rebuild;
- source deletion failure does not mark a completed job failed;
- source retention/deletion only occurs after the durable terminal outcome;
- status/list APIs reject cross-pharmacy access and do not leak source metadata;
- malformed or unauthorized task pharmacy scope fails closed.

Run focused PostgreSQL integration tests and worker/queue contract tests, then the relevant repository quality gates. A passing unit test alone is not proof of broker, object-store or database failure recovery.

## Evidence and references

Current implementation inspected on the feature branch:

- `src/pharmaviyum/api/v1/ingestion.py`
- `src/pharmaviyum/ai/mortarium_rag/ingestion/tasks.py`
- `src/pharmaviyum/ai/mortarium_rag/ingestion/progress.py`
- `src/pharmaviyum/ai/mortarium_rag/vector_store.py`
- `src/pharmaviyum/ai/mortarium_rag/schemas.py`
- `src/pharmaviyum/storage/object_storage.py`
- `alembic/versions/2026_11_21_000002_pgvector_schema.py`
- `src/pharmaviyum/modules/auth/tenant.py`
- `tests/unit/test_celery_broker_recovery.py`
- `tests/integration/test_ingestion_batch_progress.py`
- `tests/unit/ai/test_pgvector_schema_contract.py`

Related guidance: [Mortarium AI Engineering](../ai/README.md), [Chunking pipeline](../ai/chunking-pipeline.md), and [AI Engineering skill](../../.agents/skills/pharmaviyum-ai-engineering/SKILL.md).

## Implementation contract refinement — independent lifecycles

The job, broker-dispatch event, and source-cleanup operation are separate state machines. Do not overload one `status` column to represent all three:

- **Job lifecycle:** `accepted`, `queued`, `processing`, `retryable_failed`, `completed`, `terminal_failed`. `stage` carries bounded progress such as `loading`, `preprocessing`, `chunking`, `embedding`, and `persisting`. When chunk writes, document-version activation, and the job's `completed` transition share one PostgreSQL transaction, `persisted` is a transaction-internal milestone, not a separately committed job state.
- **Outbox lifecycle:** `pending`, `leased`, `published` (and, if operationally required, `dead_lettered`). A published event means the broker accepted a dispatch attempt; it does not mean the ingestion job completed. Use lease expiry and a stable event ID so dispatcher crashes and duplicate publication remain recoverable.
- **Source cleanup lifecycle:** `pending`, `leased`, `deleted`, `retained` (or a similarly explicit policy outcome). Cleanup retries must not change a completed job back to failed. The source-retention policy, not Celery task success, determines when deletion is allowed.

### Request idempotency contract

The API should accept a caller-generated, high-entropy idempotency key for each logical submission and scope uniqueness by `(pharmacy_id, idempotency_key)`. A client retry of the same logical submission must reuse the same key. The API must also persist a canonical request fingerprint covering the source identity/content digest and behavior-affecting options (excluding credentials and secrets):

- same pharmacy + same key + same fingerprint → return the existing job and its current status;
- same pharmacy + same key + different fingerprint → return `409 Conflict`; never silently mutate or reuse the first job;
- same key in different pharmacies → independent jobs;
- missing key → either reject the request or explicitly document that the submission is not protected against client/network replay. Do not invent a server-side key on every retry and call that request idempotency.

For uploaded content, calculate SHA-256 while receiving/streaming the bytes; avoid an additional unbounded in-memory copy. For URL ingestion, fingerprint a safely normalized URL and the relevant options, but do not persist URL credentials, query secrets, or fragments. Content deduplication across intentionally distinct submissions remains a separate policy.

### Worker fencing and API visibility

A worker claim must be conditional on the current job state and a monotonically increasing attempt/fencing token (or equivalent lease generation). Every durable write from a worker must prove it still owns the current attempt; an expired/stale worker must not overwrite a newer attempt's state. Keep provider calls outside database transactions and re-check the fencing token in the final persistence transaction.

Status/list endpoints must derive pharmacy scope from authenticated server-side membership, not from a query parameter or job payload. Platform-wide visibility must be a distinct, explicitly authorized and audited capability; `CurrentSuperuser` alone should not silently imply cross-pharmacy data access unless that is the documented platform policy. Return only a safe status projection, never raw source locators, URLs, object keys, operational secrets, or unrestricted metadata.

These refinements clarify implementation contracts; they do not change the Proposed status of this ADR or authorize schema/runtime changes.
