# Pharmaviyum Product Ecosystem

## Product hierarchy

**Pharmaviyum ERP is the primary business application.** Mortarium AI is an integrated ERP capability, VERIDARIUM is a separate Quality Engineering product, and SINENSIS is the system-infrastructure subsystem within the Pharmaviyum repository.

Pharmaviyum ERP
- Mortarium AI — integrated AI for pharmacists and pharmacies
- VERIDARIUM — Engineering the Flow of Quality
  - Quality Engineering
  - Agentic Testing
  - Evidence, QA Intelligence and human review
- SINENSIS — Debian-based system-infrastructure subsystem for pharmacy workstations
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

## 4. SINENSIS — system-infrastructure subsystem

SINENSIS defines and validates a Debian-based operating environment for standardized pharmacy workstations and, later, pharmacy-local infrastructure nodes. It is part of the Pharmaviyum monorepository, not an ERP business module or a separate repository today.

- **Base OS:** Debian 13 (Trixie) is the initial target, subject to verification of the downloaded installer ISO, checksum, architecture and completed installation.
- **Kernel:** use the Debian-supported Linux kernel. A custom SINENSIS kernel is out of scope unless a demonstrated hardware, security or lifecycle requirement justifies it.
- **System profile:** SINENSIS owns the pharmacy workstation profile, approved packages, system policies and validated device integrations. GNOME is the intended desktop profile, not a verified current installation.
- **Automation:** use the repository's shared Ansible structure. Do not create a second independent Ansible control plane.
- **Validation:** QEMU runs an isolated guest; Docker Compose orchestrates the development harness and noVNC exposes its console through a private browser port. This is not production remote desktop.
- **Application boundary:** Pharmaviyum ERP runs above the OS. Its business logic, data ownership and authorization remain independent of SINENSIS internals.
- **Lifecycle:** SINENSIS has separately versioned system-image/configuration artifacts, tests and release criteria while remaining in the monorepository.

The target is a reproducible workstation image, controlled package/configuration management, security updates, recovery procedures and representative hardware validation. These are roadmap objectives, not verified production capabilities. The downloaded Debian installer ISO is an input artifact, not a finished SINENSIS image.

See [SINENSIS architecture](../sinensis-os/ARCHITECTURE.md), [development bootstrap](../sinensis-os/README.md) and [Web Desktop guide](../sinensis-os/web-desktop/README.md).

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
