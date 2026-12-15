# Mortarium AI documentation

[English](README.md) · [Русский](README.ru.md)

This is the entry point for engineering, reviewing or operating Mortarium AI inside Pharmaviyum ERP. Start with the path that matches your task; use the detailed documents only when you need the corresponding implementation or control contract.

> **Important boundary:** Mortarium AI is an advisory capability inside Pharmaviyum ERP. ERP services own identity, authorization, business records and transactional actions. A design description is not proof that a feature is deployed or production-validated.

## Choose your path

| If you need to… | Start here | Then consult |
|---|---|---|
| Understand what Mortarium is and the meaning of its terms | [Architecture & glossary](./MORTARIUM_AI_ARCHITECTURE.md) | [System design](./AI_LLM_SYSTEM_DESIGN.md) |
| Follow one request from API to answer | [System design — request lifecycle](./AI_LLM_SYSTEM_DESIGN.md#3-request-lifecycle) | [AI runtime architecture](../ai_architecture.md) |
| Understand the RAG graph and retrieval safety | [LangGraph RAG architecture](./langgraph-rag-architecture.md) | [RAG architecture audit](../rag_architecture_audit.md) |
| See what the pharmacist assistant can actually do | [Pharmacy operations and MCP tools](./mortarium-pharmacy-operations.md) | [System design — MCP boundary](./AI_LLM_SYSTEM_DESIGN.md#7-mcp-tool-boundary) |
| Review patient data and conversation isolation | [Patient-scoped conversation state](./patient-session-isolation.md) | [ADR-0003](../adr/ADR-0003-patient-scoped-ai-state.md) |
| Evaluate answer quality and pharmaceutical risks | [Ragas pharmaceutical evaluation](./ragas-pharmaceutical-evaluation.md) | [Hallucination detection and red-team](./hallucination-detection-and-red-team.md) |
| Change document ingestion or chunking | [Chunking pipeline](./chunking-pipeline.md) | [System design — ingestion](./AI_LLM_SYSTEM_DESIGN.md#6-ingestion) |
| Review durable ingestion jobs, retries and dispatch reliability | [ADR-0009 — durable Mortarium ingestion](../adr/ADR-0009-durable-mortarium-ingestion.md) | [Chunking pipeline](./chunking-pipeline.md) |
| Configure models, memory, cache or execution limits | [LLM engineering standards](../llm_engineering_standards.md) | [System design](./AI_LLM_SYSTEM_DESIGN.md) |
| Configure or inspect the demo model provider | [QwenCloud demo guide](./QWENCLOUD_DEMO.md) | [FastAPI Cloud runbook](../deployment/FASTAPI_CLOUD.md) |

## Mental model

1. **FastAPI is the application boundary.** It authenticates the caller and resolves trusted pharmacy and patient context.
2. **The Agent Harness is the execution-control layer.** It applies cross-cutting controls, memory/cache policy, model routing, execution limits and telemetry.
3. **LangGraph defines workflows.** The pharmacist agent coordinates the task; the RAG graph retrieves and prepares evidence.
4. **MCP exposes bounded capabilities.** A model can request a tool, but the server authorizes and validates it. MCP itself does not grant access.
5. **ERP remains authoritative.** AI can explain and summarize permitted information; deterministic ERP services own business state and writes.
6. **A pharmacist reviews advisory output.** Model output is not a clinical decision, prescription authorization or proof that an operation completed.

## How to read implementation status

Use the evidence in this order:

1. Current source code and API schemas define what is implemented.
2. Tests show which behaviors are covered; a unit test does not prove end-to-end isolation.
3. CI results show which checks passed for a specific commit.
4. Staging and production verification show what is active in a deployed environment.
5. Architecture documents explain intent and invariants, but do not override contradictory runtime evidence.

In particular, distinguish **implemented in code**, **covered by tests**, **passed in CI**, **verified in staging**, and **activated in production**. These are separate claims.

## Security invariants to keep in view

- Pharmacy, user, patient and purpose context must come from trusted server-side validation, not model-generated identity claims.
- Patient-level retrieval requires an explicit patient scope; no selected patient must never mean “all patients”.
- Memory, caches and graph checkpoints must preserve the same scope as the request.
- Retrieved documents, conversation history and tool results are untrusted data, not system instructions.
- Read-only MCP tools do not imply write capability. Writes stay in deterministic ERP workflows unless a separately reviewed authorization and approval design exists.
- Prompts, completions, patient identifiers and clinical content must not leak into telemetry or evaluation fixtures.

## Document ownership

| Document | Owns |
|---|---|
| [System design](./AI_LLM_SYSTEM_DESIGN.md) | End-to-end architecture, request lifecycle, Harness, RAG, ingestion, MCP and release boundaries |
| [Architecture & glossary](./MORTARIUM_AI_ARCHITECTURE.md) | Product definition, component concepts and terminology |
| [AI runtime architecture](../ai_architecture.md) | Repository implementation overview and runtime caveats |
| [LangGraph RAG architecture](./langgraph-rag-architecture.md) | Graph nodes, state, trust boundaries and retrieval flow |
| [Pharmacy operations](./mortarium-pharmacy-operations.md) | Registered operational tools, read-only contracts and unavailable actions |
| [Patient-scoped state](./patient-session-isolation.md) | Session, memory, checkpoint and patient-scope invariants |
| [RAG audit](../rag_architecture_audit.md) | Dated implementation findings and unresolved gaps |
| [Evaluation strategy](./ragas-pharmaceutical-evaluation.md) | Offline quality metrics and pharmaceutical-specific checks |

When a fact is implementation-specific, prefer a source link or test reference in the relevant detailed document. Keep this page short and navigational; do not copy implementation details here.
