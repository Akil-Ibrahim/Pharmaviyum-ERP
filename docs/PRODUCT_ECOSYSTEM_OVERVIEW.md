# Pharmaviyum Product Ecosystem

## Product hierarchy

**Pharmaviyum ERP is the primary product.** The AI and quality engineering capabilities are complementary directions built around this central pharmacy platform.

Pharmaviyum ERP
- Pharmaviyum AI
  - Pharmacist-facing AI assistance
  - Pharmacy-domain knowledge and contextual workflows
  - Mortarium AI — pharmacist-facing assistant
- VERIDARIUM — Engineering the Flow of Quality
  - Quality Engineering
  - Agentic Testing
  - Evidence, QA Intelligence and human review

## 1. Pharmaviyum ERP — the primary product

Pharmaviyum ERP is the central pharmacy ERP/CRM platform. It owns the pharmacy business domain and operational workflows, including prescriptions, dispensing, POS, product reference data, inventory, batches, expiry control, FEFO, procurement, suppliers, receiving, stock transfers and auditability.

The ERP is the reference product and the main context in which the ecosystem's pharmacy-specific AI capabilities are designed and validated.

## 2. Pharmaviyum AI — AI for pharmacies and pharmacists

Pharmaviyum AI is the integrated AI layer of Pharmaviyum ERP and the reference implementation of AI applied to pharmacy operations and pharmacist workflows.

Its scope includes pharmacist-facing assistance and decision support; pharmacy-domain knowledge and retrieval; contextual workflows grounded in authorized ERP data; LangGraph-based RAG and evaluation; safety boundaries, patient-context isolation, traceability and human oversight.

**Mortarium AI** is the pharmacist-facing assistant within Pharmaviyum AI. The names describe different levels: Pharmaviyum AI is the umbrella AI capability; Mortarium AI is the named assistant experience. The pharmacist remains responsible for professional decisions. AI must not independently authorize dispensing or replace clinical judgment.

## 3. VERIDARIUM — Engineering the Flow of Quality

VERIDARIUM is the dedicated Quality Engineering & Agentic Testing platform. It establishes an evidence-driven engineering process across requirements analysis, risk assessment, scenario design, controlled execution, evidence collection, result intelligence and human review.

VERIDARIUM is used to strengthen the quality of Pharmaviyum ERP and its AI-enabled workflows. Its architecture and product positioning are also intended to support quality engineering for software beyond the pharmacy domain.

Its philosophy is **From Detection to Truth**: VERI evokes *veritas* (truth, authenticity and reliability); D is the brand mnemonic **DISCERNERE** (to distinguish, separate and discern); -ARIUM evokes a designated environment for investigation and engineering evidence.

VERIDARIUM is a coined brand construction, not a literal classical Latin word. These are brand associations, not a strict etymological decomposition. See [the detailed brand philosophy](./ai/VERIDARIUM_BRAND_PHILOSOPHY.md).

## Product boundaries

| Product | Primary responsibility | Does not replace |
|---|---|---|
| Pharmaviyum ERP | Pharmacy operations and business workflows | — |
| Pharmaviyum AI | Pharmacy-focused AI capabilities and pharmacist assistance | Pharmacist judgment or ERP authorization controls |
| Mortarium AI | Named pharmacist-facing assistant within Pharmaviyum AI | Pharmaviyum AI as the umbrella capability |
| VERIDARIUM | Software quality engineering, agentic testing and evidence | ERP workflows, pharmacist assistance, deterministic test assertions or human release authority |

## Documentation and implementation status

This document defines product positioning and architectural ownership. It does not claim that every described capability is fully implemented or production-ready. Each capability must be assessed against its canonical architecture document, code, tests, CI evidence and runtime verification.

- [Pharmaviyum AI architecture and glossary](./ai/MORTARIUM_AI_ARCHITECTURE.md)
- [Pharmaviyum AI system design](./ai/AI_LLM_SYSTEM_DESIGN.md)
- [VERIDARIUM product and implementation guide](./ai/agentic-testing-demo.md)
- [VERIDARIUM brand philosophy](./ai/VERIDARIUM_BRAND_PHILOSOPHY.md)
