# Pharmaviyum Product Ecosystem

ESSENTYS is Pharmaviyum's Debian-based Enterprise Pharmacy Infrastructure Platform. It standardizes, provisions, configures, secures and manages pharmacy workstations and pharmacy-local server nodes. Debian provides the base operating system; the shared Ansible automation applies configuration and deploys approved workloads. ESSENTYS is a separate ecosystem product, not an ERP module.

## Product hierarchy

**Pharmaviyum ERP is the primary business application.** Mortarium AI is an integrated ERP capability. VERIDARIUM is a separate Quality Engineering product integrated with the ESSENTYS management experience. ESSENTYS is Pharmaviyum's separate Debian-based Enterprise Pharmacy Infrastructure Platform within the engineering ecosystem and monorepository.

- **Pharmaviyum ERP** — the primary pharmacy business application
  - Mortarium AI — integrated AI for pharmacists and pharmacies
- **VERIDARIUM** — Engineering the Flow of Quality
  - Quality Engineering
  - Agentic Testing
  - Evidence, QA Intelligence and human review
- **ESSENTYS** — Enterprise Pharmacy Infrastructure Platform, based on Debian
  - Explicit server and workstation profiles on a Debian-supported Linux kernel
  - Shared Ansible automation for provisioning, configuration and approved ERP deployment
  - Image pipeline, system validation and QEMU/noVNC development environment
  - Operator-facing integration with VERIDARIUM; the QA product remains independently deployable

## 1. Pharmaviyum ERP — the primary product

Pharmaviyum ERP is the central pharmacy ERP platform with integrated CRM capabilities. It owns the pharmacy business domain and operational workflows, including prescriptions, dispensing, POS, product reference data, inventory, batches, expiry control, FEFO, procurement, suppliers, receiving, stock transfers and auditability.

The ERP is the reference product and the main context in which the ecosystem's pharmacy-specific AI capabilities are designed and validated.

## 2. Mortarium AI — integrated AI for pharmacists and pharmacies

**Mortarium AI** is the integrated AI capability inside Pharmaviyum ERP and its reference implementation of AI for pharmacy operations and pharmacist workflows.

Its scope includes pharmacist-facing assistance and decision support; pharmacy-domain knowledge and retrieval; contextual workflows grounded in authorized ERP data; LangGraph-based RAG and evaluation; safety boundaries, patient-context isolation, traceability and human oversight. The pharmacist remains responsible for professional decisions. AI must not independently authorize dispensing or replace clinical judgment.

## 3. VERIDARIUM — Engineering the Flow of Quality

VERIDARIUM is the dedicated Quality Engineering & Agentic Testing platform. It establishes an evidence-driven engineering process across requirements analysis, risk assessment, scenario design, controlled execution, evidence collection, result intelligence and human review.

VERIDARIUM is used to engineer and validate the quality of Pharmaviyum ERP, including Mortarium AI and its AI-enabled workflows. Its architecture and product positioning are also intended to support quality engineering for software beyond the pharmacy domain. ESSENTYS may expose approved VERIDARIUM runs and evidence through an API-based management integration; VERIDARIUM retains ownership of test execution, assertions and QA evidence. By default it runs centrally or in CI, not as a mandatory service on every pharmacy server. See the [full VERIDARIUM product and engineering description](./quality/VERIDARIUM.md) and [ESSENTYS architecture](../essentys-os/ARCHITECTURE.md).

Its philosophy is **From Detection to Truth**: VERI evokes *veritas* (truth, authenticity and reliability); D is the brand mnemonic **DISCERNERE** (to distinguish, separate and discern); -ARIUM evokes a designated environment for investigation and engineering evidence.

VERIDARIUM is a coined brand construction, not a literal classical Latin word. These are brand associations, not a strict etymological decomposition. See [the detailed brand philosophy](./ai/VERIDARIUM_BRAND_PHILOSOPHY.md).

## 4. ESSENTYS — Enterprise Pharmacy Infrastructure Platform

ESSENTYS provides Debian-based server and workstation profiles for pharmacy infrastructure. For an ESSENTYS-managed pharmacy server, its management surface invokes the repository's shared Ansible automation to configure the host and deploy an approved Pharmaviyum ERP release. Ansible remains the single execution/control plane; ESSENTYS does not introduce a second automation engine. Pharmaviyum ERP remains OS-independent and ESSENTYS is not a runtime prerequisite. VERIDARIUM is integrated into the ESSENTYS operator experience through APIs, but remains an independent QA service, normally hosted centrally or in CI rather than installed on every pharmacy server. Windows remains a required workstation compatibility target; Android supports mobile POS/terminals, and other Linux distributions are additional server/terminal targets. ESSENTYS remains part of the Pharmaviyum monorepository, with its own system-image lifecycle. These are target capabilities, not claims that the complete management UI, deployment workflow, platform matrix or peripherals have already passed validation.

See the [ESSENTYS architecture](../essentys-os/ARCHITECTURE.md).

## Operating-system compatibility strategy

| Platform | Strategic role | Scope |
|---|---|---|
| ESSENTYS (Debian-based) | Reference infrastructure platform | Managed pharmacy servers and workstations; independently versioned system images |
| Windows | Required compatibility | Existing pharmacy desktops and POS workstations |
| Android | Mobile platform target | Mobile POS and handheld terminals |
| Other Linux distributions | Additional compatibility | Server and terminal environments, subject to explicit support matrices |

ERP application logic and business authorization must not depend on ESSENTYS internals. Device integration must use documented application interfaces or OS-specific adapters, with hardware compatibility validated per device model.

## Product boundaries

| Product | Primary responsibility | Does not replace |
|---|---|---|
| Pharmaviyum ERP | Pharmacy operations and business workflows | — |
| Mortarium AI | Integrated pharmacist-facing AI capability inside Pharmaviyum ERP | Pharmacist judgment or ERP authorization controls |
| VERIDARIUM | Software quality engineering, agentic testing and evidence | ERP workflows, pharmacist assistance, deterministic test assertions or human release authority |
| ESSENTYS | Debian-based server/workstation profiles, infrastructure lifecycle and deployment management surface | ERP business logic, AI assistance, VERIDARIUM's QA execution/assertions or application authorization controls |

## Documentation and implementation status

This document defines product positioning and architectural ownership. It does not claim that every described capability is fully implemented or production-ready. Each capability must be assessed against its canonical architecture document, code, tests, CI evidence and runtime verification.

- [Mortarium AI architecture and glossary](./ai/MORTARIUM_AI_ARCHITECTURE.md)
- [Mortarium AI system design](./ai/AI_LLM_SYSTEM_DESIGN.md)
- [VERIDARIUM product and implementation guide](./ai/agentic-testing-demo.md)
- [VERIDARIUM brand philosophy](./ai/VERIDARIUM_BRAND_PHILOSOPHY.md)
