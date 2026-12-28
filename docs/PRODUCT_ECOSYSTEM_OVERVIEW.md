# Pharmaviyum Product Ecosystem

## Product hierarchy

**Pharmaviyum ERP is the primary application product.** Mortarium AI, VERIDARIUM and SINENSIS OS provide complementary application, quality-engineering and operating-system capabilities around the pharmacy platform.

Pharmaviyum ERP
- Mortarium AI — integrated AI for pharmacists and pharmacies
- VERIDARIUM — Engineering the Flow of Quality
  - Quality Engineering
  - Agentic Testing
  - Evidence, QA Intelligence and human review
- SINENSIS OS — Debian-based operating system for pharmacy workstations
  - GNOME desktop and system-level configuration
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

## 4. SINENSIS OS — operating system for pharmacy workstations

SINENSIS OS is an experimental, Debian Stable-based Linux distribution intended to provide a consistent operating-system foundation for pharmacy workstations. It is developed separately from the ERP application and has its own system build, validation and release lifecycle.

### Architecture and responsibilities

- **Operating-system foundation:** Debian Stable, initially targeting Debian 13 (Trixie) on x86_64. The prototype uses the Debian-supported kernel; a separately versioned SINENSIS kernel is a future milestone, not a current feature.
- **Desktop:** GNOME is the intended default desktop environment. Its visual identity, workstation configuration and package profile are development goals.
- **Application layer:** Pharmaviyum ERP runs above the operating system. Mortarium AI remains part of the ERP application layer; VERIDARIUM remains a separate quality-engineering product.
- **Development environment:** QEMU provides an isolated guest VM, Docker Compose orchestrates the harness, and noVNC exposes the graphical console through a private browser port. The host operating system and kernel remain unchanged.
- **Persistent storage:** the guest disk uses QCOW2 in a Docker volume. The unattended-install prototype requires a separate new disk and refuses to overwrite an existing disk.
- **Installation:** the default flow supports manual Debian installation. An opt-in preseed-based Debian 13 and GNOME installation path is under development and requires end-to-end verification.

### Intended direction

SINENSIS OS is intended to evolve toward a reproducible pharmacy workstation image, controlled package and configuration management, update and recovery procedures, and hardware validation. These are roadmap objectives, not verified production capabilities. The current prototype must not be used for patient data or production pharmacy infrastructure.

See the [SINENSIS OS architecture and roadmap](../sinensis-os/README.md) and [Web Desktop development guide](../sinensis-os/web-desktop/README.md).

## Product boundaries

| Product | Primary responsibility | Does not replace |
|---|---|---|
| Pharmaviyum ERP | Pharmacy operations and business workflows | — |
| Mortarium AI | Integrated pharmacist-facing AI capability inside Pharmaviyum ERP | Pharmacist judgment or ERP authorization controls |
| VERIDARIUM | Software quality engineering, agentic testing and evidence | ERP workflows, pharmacist assistance, deterministic test assertions or human release authority |
| SINENSIS OS | Operating system and system configuration for pharmacy workstations | ERP, AI assistance, quality engineering or application authorization controls |

## Documentation and implementation status

This document defines product positioning and architectural ownership. It does not claim that every described capability is fully implemented or production-ready. Each capability must be assessed against its canonical architecture document, code, tests, CI evidence and runtime verification.

- [Mortarium AI architecture and glossary](./ai/MORTARIUM_AI_ARCHITECTURE.md)
- [Mortarium AI system design](./ai/AI_LLM_SYSTEM_DESIGN.md)
- [VERIDARIUM product and implementation guide](./ai/agentic-testing-demo.md)
- [VERIDARIUM brand philosophy](./ai/VERIDARIUM_BRAND_PHILOSOPHY.md)
