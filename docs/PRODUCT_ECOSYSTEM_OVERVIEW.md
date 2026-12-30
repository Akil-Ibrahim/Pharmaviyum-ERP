# Pharmaviyum Product Ecosystem

SINENSIS is Pharmaviyum's own Debian-based workstation platform. Debian provides the base operating system; SINENSIS defines the standardized workstation environment, security baseline, system services and configuration lifecycle. Shared Ansible automation provisions and maintains the desired configuration; it is not a separate product or a second management plane. SINENSIS is a separate ecosystem product, not an ERP module.

## Product hierarchy

**Pharmaviyum ERP is the primary business application.** Mortarium AI is an integrated ERP capability. VERIDARIUM is a separate Quality Engineering product. SINENSIS is a separate Debian-based reference workstation platform within the Pharmaviyum engineering ecosystem and monorepository.

- **Pharmaviyum ERP** — the primary pharmacy business application
  - Mortarium AI — integrated AI for pharmacists and pharmacies
- **VERIDARIUM** — Engineering the Flow of Quality
  - Quality Engineering
  - Agentic Testing
  - Evidence, QA Intelligence and human review
- **SINENSIS** — Debian-based reference workstation platform for standardized pharmacy workstations
  - Debian-supported Linux kernel and pharmacy-specific workstation profile
  - Shared Ansible automation, image pipeline and system validation
  - QEMU/noVNC development and validation environment

## 1. Pharmaviyum ERP — the primary product

Pharmaviyum ERP is the central pharmacy ERP platform with integrated CRM capabilities. It owns the pharmacy business domain and operational workflows, including prescriptions, dispensing, POS, product reference data, inventory, batches, expiry control, FEFO, procurement, suppliers, receiving, stock transfers and auditability.

The ERP is the reference product and the main context in which the ecosystem's pharmacy-specific AI capabilities are designed and validated.

## 2. Mortarium AI — integrated AI for pharmacists and pharmacies

**Mortarium AI** is the integrated AI capability inside Pharmaviyum ERP and its reference implementation of AI for pharmacy operations and pharmacist workflows.

Its scope includes pharmacist-facing assistance and decision support; pharmacy-domain knowledge and retrieval; contextual workflows grounded in authorized ERP data; LangGraph-based RAG and evaluation; safety boundaries, patient-context isolation, traceability and human oversight. The pharmacist remains responsible for professional decisions. AI must not independently authorize dispensing or replace clinical judgment.

## 3. VERIDARIUM — Engineering the Flow of Quality

VERIDARIUM is the dedicated Quality Engineering & Agentic Testing platform. It establishes an evidence-driven engineering process across requirements analysis, risk assessment, scenario design, controlled execution, evidence collection, result intelligence and human review.

VERIDARIUM is used to engineer and validate the quality of Pharmaviyum ERP, including Mortarium AI and its AI-enabled workflows. Its architecture and product positioning are also intended to support quality engineering for software beyond the pharmacy domain. See the [full VERIDARIUM product and engineering description](./quality/VERIDARIUM.md).

Its philosophy is **From Detection to Truth**: VERI evokes *veritas* (truth, authenticity and reliability); D is the brand mnemonic **DISCERNERE** (to distinguish, separate and discern); -ARIUM evokes a designated environment for investigation and engineering evidence.

VERIDARIUM is a coined brand construction, not a literal classical Latin word. These are brand associations, not a strict etymological decomposition. See [the detailed brand philosophy](./ai/VERIDARIUM_BRAND_PHILOSOPHY.md).

## 4. SINENSIS — pharmacy workstation platform

SINENSIS is Pharmaviyum's Debian-based reference workstation platform for standardized pharmacy workstations. It uses the Debian-supported Linux kernel and shared Ansible automation, while Pharmaviyum ERP remains OS-independent. Windows is a required compatibility target; Android supports mobile POS/terminals, and other Linux distributions are additional server/terminal targets. SINENSIS remains part of the Pharmaviyum monorepository, with its own system-image lifecycle. These are target compatibility commitments, not claims that every platform and peripheral has already passed validation.

See the [SINENSIS architecture](../sinensis-os/ARCHITECTURE.md).

## Operating-system compatibility strategy

| Platform | Strategic role | Scope |
|---|---|---|
| SINENSIS (Debian-based) | Reference platform | Standardized pharmacy workstations; independently versioned system images |
| Windows | Required compatibility | Existing pharmacy desktops and POS workstations |
| Android | Mobile platform target | Mobile POS and handheld terminals |
| Other Linux distributions | Additional compatibility | Server and terminal environments, subject to explicit support matrices |

ERP application logic and business authorization must not depend on SINENSIS internals. Device integration must use documented application interfaces or OS-specific adapters, with hardware compatibility validated per device model.

## Product boundaries

| Product | Primary responsibility | Does not replace |
|---|---|---|
| Pharmaviyum ERP | Pharmacy operations and business workflows | — |
| Mortarium AI | Integrated pharmacist-facing AI capability inside Pharmaviyum ERP | Pharmacist judgment or ERP authorization controls |
| VERIDARIUM | Software quality engineering, agentic testing and evidence | ERP workflows, pharmacist assistance, deterministic test assertions or human release authority |
| SINENSIS | Debian-based system profile, workstation configuration and system lifecycle artifacts | ERP business logic, AI assistance, quality engineering or application authorization controls |

## Documentation and implementation status

This document defines product positioning and architectural ownership. It does not claim that every described capability is fully implemented or production-ready. Each capability must be assessed against its canonical architecture document, code, tests, CI evidence and runtime verification.

- [Mortarium AI architecture and glossary](./ai/MORTARIUM_AI_ARCHITECTURE.md)
- [Mortarium AI system design](./ai/AI_LLM_SYSTEM_DESIGN.md)
- [VERIDARIUM product and implementation guide](./ai/agentic-testing-demo.md)
- [VERIDARIUM brand philosophy](./ai/VERIDARIUM_BRAND_PHILOSOPHY.md)
