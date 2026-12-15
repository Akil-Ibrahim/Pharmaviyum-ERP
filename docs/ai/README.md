# AI Engineering Documentation

[English](README.md) · [Русский](README.ru.md)

This section documents Mortarium AI and the supporting LLM/RAG engineering system. It separates architecture and design intent from source-level implementation audits, evaluation procedures and operational boundaries.

## Start here

1. [Mortarium AI architecture and glossary](./MORTARIUM_AI_ARCHITECTURE.md) — vocabulary and component relationships.
2. [AI/LLM system design](./AI_LLM_SYSTEM_DESIGN.md) — system lifecycle, Agent Harness, LangGraph, RAG, MCP, safety and evaluation.
3. [LangGraph RAG architecture](./langgraph-rag-architecture.md) — graph execution, state, retrieval and persistence.
4. [AI architecture notes](../ai_architecture.md) and [RAG architecture audit](../rag_architecture_audit.md) — implementation-oriented architecture and dated findings.

## Architecture and execution

- [Mortarium AI architecture](./MORTARIUM_AI_ARCHITECTURE.md) — terminology and boundaries.
- [AI/LLM system design](./AI_LLM_SYSTEM_DESIGN.md) — target system design and engineering lifecycle.
- [LangGraph RAG architecture](./langgraph-rag-architecture.md) — graph nodes, state transitions and retrieval flow.
- [Patient session isolation](./patient-session-isolation.md) — patient-scoped state, memory and checkpoint isolation requirements.
- [Pharmacy operations](./mortarium-pharmacy-operations.md) — pharmacist-facing workflows and tool boundaries.
- [Chunking pipeline](./chunking-pipeline.md) — document chunking implementation and target design.

## Evaluation and safety

- [Pharmaceutical RAG evaluation](./ragas-pharmaceutical-evaluation.md) — evaluation methodology and pharmacy-specific metrics.
- [Hallucination detection and red-team](./hallucination-detection-and-red-team.md) — groundedness, adversarial testing and safe abstention.
- [AI engineering standards](../llm_engineering_standards.md) — context budgets, routing, caching, memory and MCP.
- [QwenCloud demo](./QWENCLOUD_DEMO.md) — demo provider configuration and quota safeguards.

## Reading and evidence rules

- Treat design documents as design intent unless they explicitly link to verified implementation.
- Treat dated audits as snapshots; check their reviewed commit and date before relying on findings.
- A tool being described does not prove it is enabled, authorized or safe in every runtime.
- Keep tenant isolation, patient-data authorization and least-privilege tool execution explicit.
- Distinguish retrieval quality, answer quality, citation correctness and clinical safety; do not collapse them into one score.
- Do not treat offline evaluation, synthetic benchmarks or Demo behavior as Production validation.

## Related documentation

- [System context](../architecture/system-context.md) — application and service boundaries.
- [Pharmacy workflow](../workflows/pharmacy-workflow.en.md) — business process context.
- [Engineering benchmark requirements](../devops/ENGINEERING_BENCHMARK_REQUIREMENTS.md) — cross-domain evidence contract.
- [OpenTelemetry](../observability/opentelemetry.md) — telemetry and privacy boundaries.
