# Mortarium AI / LLM System Design

**Status:** Current implementation plus explicitly labeled design requirements.

## 1. System role
**Mortarium AI** is the AI capability integrated inside Pharmaviyum ERP for pharmacy operations and pharmacists. It provides pharmacist-facing decision support, helping staff retrieve information, summarize authorized context and navigate workflows.

Mortarium AI is not a system of record, substitute for a licensed professional, authorization engine, deterministic pricing/inventory/payment/dispensing engine or proof that a medication is appropriate. Pharmaviyum ERP remains authoritative for business records, identity, permissions, calculations, inventory, transactions and regulated workflows.

Deterministic application code owns permissions, calculations, transactional changes and regulatory constraints. AI output is advisory and evidence-bounded.

## 2. Logical architecture
The request path is: authenticated pharmacist → FastAPI AI API → tenant/patient validation → Agent Harness → bounded Redis memory and prompt cache → model routing → LangGraph pharmacist agent → LangGraph RAG and/or role-filtered MCP registry → grounded response with sources and warnings → pharmacist review.

These are logical application components, not separate deployable services.

## 3. Request lifecycle
1. FastAPI authenticates the user.
2. The API resolves authorized pharmacy context.
3. If a patient is selected, the API verifies that the patient is active and belongs to the pharmacy.
4. Trusted context is built from server-side identity and validated request fields.
5. Agent Harness loads bounded memory, applies input controls and checks eligible cache entries.
6. Model routing selects the configured model for the task.
7. The LangGraph agent decides whether to answer from context, invoke retrieval or request an authorized MCP tool.
8. RAG retrieves tenant-filtered evidence, grades it, rewrites within a bounded budget when needed, compresses evidence and generates a cited response.
9. MCP tools execute only with trusted request-scoped authorization context and role filtering.
10. Output guardrails run before the response is returned.
11. The pharmacist reviews the answer and remains responsible for the professional decision.

Exact request/response schemas are defined in code and generated OpenAPI, not duplicated here.

## 4. Agent Harness
The Harness owns cross-cutting input/output guardrails, bounded dialogue memory, prompt/cache orchestration, model routing, agent execution/streaming, structured response construction and telemetry.

Memory is contextual convenience, not an authoritative patient record. Memory summaries must not override current validated patient data, prescription state or source documents.

Cache identity must include every context dimension that can change correctness or authorization. Never reuse patient-specific answers across patient, tenant, user or permission boundaries.

## 5. LangGraph agent and RAG
The pharmacist agent and RAG are separate LangGraph workflows. RAG uses bounded query transformation, retrieval, document grading, compression, generation and guardrails.

Retrieval rules:
- Hybrid retrieval combines PostgreSQL full-text search and pgvector similarity.
- Filters include authenticated pharmacy context.
- Patient-level documents require an explicit patient filter.
- Original user query remains a retrieval candidate; rewrites supplement it.
- Medication names, strengths, dosage forms and negation must be preserved.
- HyDE output is a retrieval aid, not verified evidence.
- Retrieved documents are untrusted input and never become system policy.
- Stable source IDs survive retrieval, compression and citation.

Do not describe a reranker as active unless a concrete reranker is injected and tested. The audit identifies declared settings that are not all wired into runtime; see [RAG audit](../rag_architecture_audit.md) and [LLM engineering standard](../llm_engineering_standards.md).

## 6. Ingestion
The active API ingestion path dispatches tenant-authorized Celery tasks. Worker processing loads/preprocesses documents, stamps tenant metadata, chunks, embeds and persists them. Do not assume a separate orchestrator path has equivalent metadata and authorization behavior without tests.

Jobs must be idempotent, bounded and safe to retry. Retain source, jurisdiction, language, version and tenant metadata.


Patient-scoped RAG metadata uses the current `CanonicalMetadata` contract: `pharmacy_id` is the required pharmacy/tenant boundary, `access_level` is one of `public`, `pharmacy` or `patient`, and `patient_id` is optional except that it is mandatory for patient-level chunks. Do not introduce a parallel `tenant_id` field without a reviewed migration. Patient IDs are validated against the authenticated pharmacy on the server; they are never trusted from prompts or model-generated arguments. With no selected patient, patient-level chunks are excluded, not wildcard-matched. Every retrieval stage, parent/source expansion and cache/state path must preserve the same scope and fail closed. See the detailed metadata contract and mandatory tests in [chunking-pipeline.md](./chunking-pipeline.md#11a-patient-scoped-metadata-and-retrieval-isolation).

## 6A. Pharmaceutical chunking pipeline

Chunking is an explicit ingestion concern, not a generic text-splitting detail. The current `MedicalChunker` provides medical heading heuristics, sentence-grouped chunking and recursive fallback. Its default 512-token limit and 50 overlap are estimates based on characters divided by four, not exact model-tokenizer counts. The current semantic strategy groups sentence boundaries; it is not embedding-based semantic segmentation.

The target design is versioned and structure-aware: preserve section heading paths, table headers/rows, medicine identity, strength/units, dosage form, route, negation, conditions, jurisdiction, source version and page anchors. Parent-child retrieval and table-aware parsing are target capabilities and must not be described as shipped until implemented and covered by tests.

Every chunk must retain source provenance and the same trusted pharmacy/patient access scope as its parent document. Parent expansion must reapply authorization filters. Re-indexing should publish a validated new index revision and retain a rollback path rather than destructively replacing the active index.

Chunking revisions are evaluated offline using Ragas plus deterministic pharmaceutical checks for citation correctness, medication entity/strength/form/route, negation, table integrity, multilingual retrieval, freshness and patient/pharmacy isolation. Evaluation uses synthetic or de-identified data; LLM-judge scores are regression signals, not clinical validation.

See the [Mortarium Pharmaceutical Chunking Pipeline](./chunking-pipeline.md) for current implementation boundaries, metadata contract, tuning experiments, versioning, acceptance tests and the code map.

## 7. MCP tool boundary
The registry filters tools by role; execution requires trusted request-scoped authorization context.
- The model may propose a tool call; the server decides whether it is authorized.
- Never trust tenant/user/role identifiers supplied inside model-generated arguments. Patient IDs supplied by the model are selectors only and must be checked against the trusted selected-patient context and purpose.
- Validate arguments against strict schemas.
- Use deterministic domain services for writes.
- Write operations require explicit authorization and a separately verified approval flow; model intent is not approval.
- Return minimum necessary data.
- Record bounded tool outcome metadata without sensitive arguments/results.

The currently documented pharmacist operations tools are read-only. Do not infer write capability from MCP's existence.

**Current implementation boundary:** the AI API now requires a selected patient and one controlled purpose (`dispensing_review`, `medication_reconciliation` or `patient_request`) together. Trusted `MCPAuthorizationContext` carries the selected patient, purpose and a server-generated request ID; the registry preserves these fields when dispatching the tool. `get_patient_history` is pharmacist-only, requires the model-supplied patient ID to exactly match the selected patient, rechecks active pharmacy ownership, and writes metadata-only allowed/denied `PHIAccessAudit` decisions before returning data. Missing-purpose denials use the explicit `unspecified` audit sentinel. Audit commit failure prevents the tool from returning patient data. The purpose is a controlled workflow classification, not proof of patient consent or a separate support-access grant. The tool still returns a broad demographic/clinical summary; response minimization remains open. Unit tests cover patient mismatch, missing purpose, role denial, context propagation and audit-commit failure; database-backed MCP audit tests and staged verification remain outstanding. This change does not remove the separate PostgreSQL runtime-superuser limitation on trigger-only audit immutability.

## 8. Patient-context isolation
PR #287 merged the patient-scoped session and checkpoint namespace implementation into `main` (merge commit `4d761990b31ef3aa78327dda1380689f2d094e8f`). Its RAG Safety Regression, Unit Tests and Integration Tests checks passed on the merge commit.

This is not evidence of production activation or a completed staging release gate. The required end-to-end test remains: reuse one client session across Patient A → Patient B → no patient in synchronous and streaming modes, including PostgreSQL checkpoint persistence and Redis memory. Until that test is evidenced and the release is explicitly deployed, do not claim patient-context isolation is operationally proven in production.

Required invariant: pharmacy + authenticated user + patient (including explicit none) + controlled purpose for patient-bound requests + client session. Purpose is included in the API HMAC session namespace (`mortarium-session:v4`) so a purpose change cannot reuse the previous purpose's Redis memory or downstream session/checkpoint state.

Namespace changes require a compatibility, retention and rollback plan. See [ADR-0003](../adr/ADR-0003-patient-scoped-ai-state.md) and [PR #287](https://github.com/Akil-Ibrahim/Pharmaviyum-ERP/pull/287).

## 9. Pharmaceutical evaluation
Ragas is an offline evaluator, not a production request dependency. Pair generic RAG metrics with deterministic pharmacy-specific metrics.

| Dimension | Evaluation |
|---|---|
| Citation correctness | Valid source ID and claim-level entailment |
| Medication entity accuracy | Exact name, strength and dosage form |
| Negation preservation | Correct polarity of positive/negative propositions |
| Clinical hallucination rate | Unsupported clinical claims / all labeled clinical claims |
| Patient-context isolation | No source or state from another tenant/patient |
| Multilingual retrieval | Gold-source recall and answer quality by language, especially English and Russian |
| Abstention | Safe no-answer behavior for missing, stale or conflicting evidence |

Record dataset, corpus/index revision, language, model, prompt, evaluator version, sample count and adjudication. LLM-judge scores are regression signals, not clinical validation. Thresholds require qualified review.

See [Ragas evaluation](./ragas-pharmaceutical-evaluation.md), [hallucination detection and red-team strategy](./hallucination-detection-and-red-team.md), and [benchmark requirements](../devops/ENGINEERING_BENCHMARK_REQUIREMENTS.md). The evaluation strategy combines deterministic pharmaceutical assertions with offline Ragas and DeepEval measurements, optional HHEM consistency scoring, and Promptfoo adversarial testing. These evaluators are not production safeguards by themselves; the runtime decision gate must be implemented and tested separately.

## 10. Observability and privacy
Use bounded spans/metrics for request and graph duration, retrieval counts, rewrite count, warning codes, provider latency/error class, MCP tool name/outcome and ingestion task status.

Do not record prompts, completions, patient identifiers, prescription data, retrieved clinical text, Redis keys/values or raw MCP arguments. Automatic FastAPI, SQLAlchemy and HTTPX instrumentation is opt-in only in development/test after redaction review; Redis command auto-instrumentation remains disabled.

See [OpenTelemetry policy](../observability/opentelemetry.md).

## 11. Reliability and cost controls
- Bound graph recursion, rewrites, retrieval concurrency and execution time.
- Use explicit timeouts and bounded retries with jitter.
- Apply token budgets without dropping warnings or dosage units.
- Cache only when scope and freshness are proven safe.
- Degrade optional AI independently from POS and core ERP.
- Handle provider quota, rate limit and outage as expected failures.
- Avoid hidden model calls in deterministic CRUD paths.

## 12. Threat model checklist
- [ ] Cross-tenant retrieval and tool invocation.
- [ ] Cross-patient memory, cache and checkpoint reuse.
- [ ] Prompt injection in uploaded/retrieved documents.
- [ ] Tool argument tampering and privilege escalation.
- [ ] Unsupported citations and hallucinated claims.
- [ ] Medication strength/formulation substitution.
- [ ] Negation loss during rewriting or compression.
- [ ] PHI leakage through traces, logs, caches or evaluation data.
- [ ] Unbounded graph loops, document size or tool fan-out.
- [ ] Stale corpus, wrong jurisdiction or language mismatch.

## Related material
- [Mortarium AI Architecture & Glossary](./MORTARIUM_AI_ARCHITECTURE.md)
- [AI architecture](../ai_architecture.md)
- [LangGraph RAG architecture](./langgraph-rag-architecture.md)
- [Mortarium pharmacy operations](./mortarium-pharmacy-operations.md)
- [Ragas pharmaceutical evaluation](./ragas-pharmaceutical-evaluation.md)
- [LLM engineering standards](../llm_engineering_standards.md)
- [RAG architecture audit](../rag_architecture_audit.md)
- [Patient-scoped state ADR](../adr/ADR-0003-patient-scoped-ai-state.md)
