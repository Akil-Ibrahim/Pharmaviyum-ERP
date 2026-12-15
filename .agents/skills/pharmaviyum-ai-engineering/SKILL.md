---
name: pharmaviyum-ai-engineering
description: Design, implement, evaluate, review, and operate Mortarium AI capabilities in Pharmaviyum. Use for LangGraph workflows, LLM integrations, RAG, retrieval, embeddings, memory, checkpoints, MCP tools, prompt/context engineering, AI security, evaluation, and observability.
---

# Pharmaviyum AI Engineering — Mortarium AI

## Mission

Engineer Mortarium AI as a bounded, evidence-grounded decision-support capability integrated into Pharmaviyum ERP. Preserve authenticated pharmacy and patient scope, data provenance, deterministic authorization, safe tool execution, measurable quality, privacy, and explicit human responsibility.

Mortarium AI is not a system of record, clinical authority, autonomous prescriber, dispensing authorization engine, or replacement for a qualified pharmacist. Pharmaviyum ERP remains authoritative for identity, permissions, patient and pharmacy records, calculations, inventory, transactions, and regulated workflows.

This skill supplements, but never overrides, repository-root `AGENTS.md`, [Pharmaviyum AI Engineering Guidelines](../../../docs/internal/PHARMAVIYUM_AI_GUIDELINES.md), [Mortarium AI Architecture](../../../docs/ai/MORTARIUM_AI_ARCHITECTURE.md), [AI Architecture](../../../docs/ai_architecture.md), accepted ADRs, source code, manifests, tests, and CI.

## Mandatory context

Before changing AI code, inspect:

1. Repository-root `AGENTS.md`.
2. `docs/internal/PHARMAVIYUM_AI_GUIDELINES.md`.
3. `docs/ai/MORTARIUM_AI_ARCHITECTURE.md` and `docs/ai_architecture.md`.
4. Relevant AI/RAG ADRs, especially patient-scoped AI state and tenant authorization decisions.
   - For ingestion reliability, include [ADR-0009 — Durable, idempotent Mortarium document ingestion](../../../docs/adr/ADR-0009-durable-mortarium-ingestion.md); treat it as Proposed until implementation and validation gates are met.
5. The owning implementation under `src/pharmaviyum/ai/`, its API entry points, dependency initialization, workers, persistence adapters, and tests.
6. [Database Engineering skill](../pharmaviyum-database-engineering/SKILL.md) and [Backend Dependency Map](../../../docs/architecture/BACKEND_DEPENDENCY_MAP.md) for session/transaction ownership.
7. `pyproject.toml` and `uv.lock` for the exact installed AI, provider, evaluation, and observability versions.

Do not infer runtime behavior from architecture diagrams alone. Verify the current implementation, effective configuration without exposing secrets, tests, and exact deployment evidence.

## Current technology boundaries

The repository currently includes LangGraph/LangChain orchestration, PostgreSQL with pgvector, Redis, Celery, configured LLM/embedding integrations, OpenTelemetry instrumentation, and an isolated Ragas evaluation dependency group. The exact active provider, model, embedding model, and deployment configuration must be verified from the relevant environment and code; never infer them from optional settings or documented defaults.

- LangGraph defines stateful workflow orchestration; it is not an authorization system.
- The Agent Harness owns cross-cutting execution controls such as model routing, memory/cache orchestration, guardrails, limits, structured output, and telemetry.
- PostgreSQL/pgvector stores durable retrieval and checkpoint data according to the existing design.
- Redis may support bounded memory/cache/coordination; it is not an authorization source or a substitute for durable business records.
- Celery owns the repository's established background ingestion path where applicable.
- Evaluation-only dependencies must remain outside the production runtime dependency set unless an explicit architecture decision changes that boundary.

Do not add another agent framework, vector database, provider SDK, orchestration layer, or observability platform without a measured requirement and an accepted decision.

## Security and trust invariants

### Identity, tenant, and patient scope

- Carry authenticated pharmacy/tenant and user context through every API, agent, retrieval, memory, checkpoint, cache, streaming, and tool-execution path.
- Retrieval must fail closed when tenant scope is absent, invalid, or unauthorized.
- Bind memory and checkpoint namespaces to the authenticated pharmacy, user, patient (including explicit no-patient scope), and session according to the accepted isolation design.
- Validate patient-to-pharmacy membership before accessing patient-scoped context.
- Do not reuse a session across patient changes unless the implementation explicitly enforces the approved isolation contract.
- Never treat a caller-provided tenant, user, patient, or scope identifier as proof of authorization.
- Test cross-scope attempts, including patient A → patient B → no-patient transitions, across memory, checkpoints, cache, streaming, and non-streaming paths where relevant.

### Untrusted content and prompt injection

Treat user prompts, uploaded documents, retrieved chunks, conversation history, tool output, provider output, and external MCP resources as untrusted data.

- Keep system policy separate from untrusted user/retrieval/tool content.
- Never interpolate retrieved text or user-controlled metadata into privileged system instructions.
- Use explicit trust labels and delimiters without assuming delimiters alone prevent prompt injection.
- Validate structured model output against strict application schemas.
- Treat model-proposed tool calls as requests, not permissions.
- Enforce authentication, authorization, argument validation, least privilege, and output minimization at the application/tool boundary.
- Do not allow retrieved content to redefine system policy or grant access to tools or records.

### Clinical and pharmacy safety

- Ground factual answers in authorized evidence and preserve source provenance.
- Keep citations stable from retrieval through generation and API response serialization.
- Detect missing, conflicting, stale, or insufficient evidence; return an explicit limitation instead of fabricating certainty.
- Refer clinical decisions to a qualified pharmacist. Never imply that model output authorizes dispensing, prescribing, diagnosis, or a change to a pharmacy business record.
- Preserve medication identity, strength, dosage form, route, quantity, units, batch/expiry, and patient context exactly as represented by authoritative sources. Never infer missing clinical attributes.
- ERP services remain authoritative for prices, inventory, FEFO, prescription validation, dispensing eligibility, and transactional writes.

## Workflow engineering

Use `pharmaviyum-codebase-design` for graph, harness, retrieval, memory, and tool-interface changes; `pharmaviyum-tdd` for deterministic regression and contract tests; `pharmaviyum-diagnosing-bugs` for provider/runtime/RAG failures; and `pharmaviyum-code-review` for independent standards and requirement-fit review. The AI-specific trust and clinical-safety rules in this skill remain authoritative for Mortarium changes.


### 1. Trace the complete execution path

For each change, map the path across API authentication, context construction, harness, graph nodes/edges, retrieval, model/provider adapters, memory/checkpoints, tool calls, output validation, citations, persistence, streaming, telemetry, and tests.

Identify the exact state fields and which component owns each one. Minimize duplicated state and implicit context propagation.

### 2. Bound execution and failure

- Set explicit provider and tool timeouts.
- Bound retries, concurrency, token/context size, document size, and execution steps.
- Retry only failures that are transient and safe to retry; do not repeat non-idempotent tools automatically.
- Define cancellation, partial-stream, provider-unavailable, rate-limit, malformed-output, and retrieval-failure behavior.
- Avoid silent paid-provider fallback or unapproved data egress.
- Keep model routing and provider configuration explicit and environment-scoped.
- Normalize provider responses using the actual installed SDK contracts; do not assume every provider returns plain text or identical usage metadata.

### 3. RAG and ingestion correctness

- Preserve the existing tenant-scoped retrieval filters and fail-closed behavior.
- Keep document provenance, source IDs, chunk metadata, embedding dimensions, and index compatibility explicit.
- Treat ingestion as a replayable workflow with tenant authorization, idempotency, bounded retries, and observable terminal states.
- Use stable source/job/document/chunk identities or a durable idempotency record so a retry after a successful database commit cannot create a second logical document. Random UUIDs generated anew on every retry are not an idempotency strategy.
- Do not delete the only recoverable source object before the durable ingestion outcome is recorded. A Redis progress/status failure after vector persistence must not turn a completed database write into a retry that can no longer read its source.
- Keep vector persistence, document-version activation, deduplication, and job terminal-state transitions consistent. If they cannot share one database transaction, define an explicit staged/compensating/reconciliation protocol.
- Treat Redis progress as an expiring operational projection, not the only durable record of ingestion intent or outcome. The current `IngestionProgressTracker` defaults to a 24-hour TTL. If retries, auditability, recovery, or reconciliation must survive Redis loss/expiry, persist the ingestion job and its state transitions in PostgreSQL and rebuild/update Redis as a projection.
- Verify the canonical ingestion entry point before adding or reviving alternate orchestrators.
- Test retrieval relevance and security separately: a relevant result is not proof of correct authorization.
- Do not change chunking, embedding models, dimensions, ranking, filters, or index schemas without compatibility analysis and evaluation evidence.

### 3.1 Verified ingestion-path caution — 2026-12-15

The active API path in `src/pharmaviyum/api/v1/ingestion.py` dispatches the Celery `ingest_document` task in `src/pharmaviyum/ai/mortarium_rag/ingestion/tasks.py`. It does not call the `IngestionOrchestrator.ingest_file()` method; targeted repository search found the orchestrator is constructed during AI initialization but did not find a call site for `ingest_file()`.

The active worker currently:
- generates new `Document` and `Chunk` UUIDs by default;
- writes chunks through `PgVectorStore.upsert()`, which commits internally;
- deletes an object-storage source after vector persistence when object storage is used;
- then updates the Redis job status to `completed`;
- has Celery retries enabled.

If the final Redis status update fails after the vector commit and source deletion, the task can be retried with the source already gone. The database may contain the chunks while the job is eventually marked failed. If a retry occurs before source deletion but after persistence, newly generated document/chunk UUIDs can also bypass the `(document_id, chunk_index)` upsert conflict key and create duplicate logical content. These are source-level failure-window risks; no runtime reproduction was performed in this audit.

The separate `IngestionOrchestrator` path commits old-version archival before chunking, embedding, and new vector upsert. If called and a later stage fails, the previous active version may remain archived without a replacement. No application caller was found by targeted search, so treat this as a latent issue in an unconfirmed path, not an active incident.

**Existing coverage inspected:** `tests/unit/test_celery_broker_recovery.py` checks bounded broker retry configuration and that an exhausted ingestion task remains a Celery FAILURE while terminal Redis status and parent-batch accounting are attempted. `tests/integration/test_ingestion_batch_progress.py` verifies atomic/idempotent Redis parent counters for duplicate child results. `tests/unit/ai/test_pgvector_schema_contract.py` verifies read-only schema checks. These tests do not exercise successful worker persistence followed by Redis completion failure, source-object deletion/retry, stable document/chunk identity across retries, or end-to-end vector-store transaction/session lifecycle. Their source was inspected, not executed during this audit.

Before changing either path, add deterministic failure-injection tests for:
1. vector commit succeeds, Redis completion update fails;
2. worker retries after source object deletion;
3. retry after persistence uses stable identities and does not duplicate chunks;
4. archival succeeds, embedding/upsert fails, previous active version remains retrievable or is restored;
5. concurrent ingestion of the same source/tenant does not assign conflicting versions.
6. Redis progress data expires or becomes unavailable after durable job state is committed; recovery reconstructs the operational view without repeating a completed vector write.

Do not refactor the worker, vector store, or version manager until these tests and the current call graph are reviewed.

### 4. Memory and checkpoint lifecycle

- Document what is persisted, where, under which scope, and for how long.
- Distinguish pseudonymous identifiers from encryption; hashing a key does not encrypt stored payloads.
- Consider retention, deletion, backup expiry, restore, migration, and legacy-key behavior explicitly.
- Never perform destructive checkpoint or memory cleanup as an incidental code change.
- Require an approved migration and rollback plan before changing key formats or deleting persisted state.

## Evaluation and observability

Evaluate AI behavior with reproducible, versioned datasets and explicit acceptance criteria.

Where relevant, measure:

- Retrieval: Recall@K, Precision@K, MRR, nDCG, and tenant-scope correctness.
- Grounding: citation presence, citation validity, claim support, and source coverage.
- Pharmacy safety: medication identity, strength/form, negation, units, patient-context isolation, and unsupported clinical claims.
- Agent execution: tool authorization, schema validity, step limits, timeout behavior, and recovery.
- Reliability: provider errors, latency distributions, retries, cancellation, and fallback behavior.
- Cost: token usage and provider cost using approved low-cardinality aggregation.

Record dataset, model/version, prompt version, embedding version, index version, evaluation code version, sample size, and execution environment with each evaluation result. Distinguish unit/adapter tests from evaluations that actually call a judge model or provider.

Observability must not expose prompts, patient identifiers, tenant identifiers, retrieved clinical text, document IDs, secrets, or other sensitive/high-cardinality values in metric labels. Apply redaction and access controls to logs and traces.

## Test strategy

Use layered coverage:

1. Unit tests for deterministic graph nodes, context construction, schema validation, filters, and guardrails.
2. Integration tests for PostgreSQL/pgvector, Redis, checkpoint persistence, ingestion, and provider adapters using controlled test dependencies.
3. Security tests for tenant and patient isolation, prompt injection, unauthorized tool calls, and data leakage.
4. Streaming and non-streaming contract tests.
5. Golden-dataset and retrieval evaluation tests with synthetic or approved de-identified data.
6. Regression tests for every previously fixed AI security or correctness failure.

Prefer deterministic local fixtures and recorded provider responses for routine CI. Label tests that require a real external model or judge; do not imply they ran when they were stubbed or skipped.

## Completion criteria

Before declaring an AI change complete, verify:

- Scope and trust boundaries are preserved.
- Output and tool arguments are schema-validated.
- Citations and provenance survive the full response path.
- Negative and failure-path tests cover the changed behavior.
- Evaluation evidence matches the claim being made.
- Telemetry is useful and privacy-safe.
- Documentation distinguishes implemented behavior, target design, and unverified deployment state.

Report the files changed, commands actually run, test/evaluation status, model/provider assumptions, security implications, and unresolved risks.

## Upstream skill compatibility

Upstream AI skills and frameworks are references, not project specifications. Adapt or reject advice that assumes another orchestration framework, vector store, provider, tenant model, memory design, clinical authority, deployment platform, or data-retention policy.

Never add a new framework or provider merely because an upstream skill demonstrates it. The existing Mortarium architecture and its accepted security invariants take precedence.
