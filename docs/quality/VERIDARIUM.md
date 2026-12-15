# VERIDARIUM — Engineering the Flow of Quality

**Product category:** AI-powered Quality Engineering & Agentic Testing platform  
**Philosophical line:** From Detection to Truth  
**Primary role in the Pharmaviyum ecosystem:** Engineering and validating the quality of Pharmaviyum ERP, including Mortarium AI and AI-enabled pharmacy workflows.

## 1. Product definition

VERIDARIUM is a Quality Engineering platform that organizes the work required to move from a requirement or observed signal to a defensible, reviewable quality conclusion.

It is not merely a test runner, a collection of Playwright scripts, or an AI chatbot that describes test output. It connects requirements, risk, test design, controlled execution, evidence, result analysis, and human review into a traceable engineering lifecycle.

Its first reference context is Pharmaviyum ERP. VERIDARIUM is used to validate the ERP's pharmacy workflows and the behavior of Mortarium AI, while its engineering model is designed to be reusable for other software systems.

## 2. Brand philosophy

### Meaning of VERIDARIUM

VERIDARIUM is a coined brand construction, not a classical Latin dictionary word or literal translation.

- **VERI — inspired by *veritas* and *verus*:** truth, authenticity, and reliability.
- **D — DISCERNERE:** a deliberate brand mnemonic based on the Latin verb meaning to distinguish, separate, or discern. It represents separating facts from assumptions, meaningful defects from noise, and verified outcomes from uncertain findings.
- **-ARIUM — inspired by the Latin *-arium* formation:** an association with a place, container, or designated environment. It evokes a space for investigation, experimentation, and engineering evidence.

These are brand associations, not a strict etymological decomposition. The sequence DARIUM is not a Latin suffix.

### From Detection to Truth

Detection is the beginning of an investigation, not its verdict. The platform's philosophy is expressed as a progression:

1. **Inspect** — observe the system and collect signals.
2. **Examine** — understand requirements, context, expected behavior, and risk.
3. **Discern** — distinguish meaningful deviations from noise, duplicates, flaky behavior, and unsupported assumptions.
4. **Verify** — evaluate findings against deterministic checks and reproducible evidence.
5. **Review** — route uncertainty and consequential decisions to an accountable human.

The goal is not to claim absolute truth. It is to make quality conclusions more reliable, explainable, reproducible, and appropriately qualified by evidence.

## 3. Engineering principles

- **Evidence before assertion:** every material quality claim should link to observable evidence and a reproducible test context.
- **Traceability by design:** requirements, risks, scenarios, runs, findings, artifacts, and review decisions should be connected.
- **Deterministic execution contracts:** AI may assist with planning and interpretation, but it must not rewrite or override deterministic assertions and execution results.
- **Bounded agency:** agents operate through explicit capabilities, allowlisted targets, scoped credentials, execution limits, and auditable actions.
- **Explicit uncertainty:** PASS, FAIL, BLOCKED, INCONCLUSIVE, and NEEDS_REVIEW are distinct outcomes; uncertainty must not be silently converted into success.
- **Reproducibility:** preserve relevant versions, configuration, inputs, environment metadata, and artifacts so a finding can be investigated again.
- **Human accountability:** engineers retain authority over defect confirmation, severity, exceptions, and release decisions.
- **Continuous feedback:** findings and review outcomes improve requirements, scenarios, risk models, and future test coverage.

## 4. Quality engineering lifecycle

| Stage | Purpose | Expected output |
|---|---|---|
| Requirements analysis | Understand intended behavior, constraints, and acceptance criteria | Requirement map and ambiguities |
| Risk analysis | Identify impact, likelihood, critical paths, and failure modes | Risk register and priorities |
| Scenario design | Derive positive, negative, boundary, regression, and exploratory scenarios | Versioned test scenarios |
| Execution planning | Select environment, data, capabilities, limits, and order | Bounded execution plan |
| Controlled execution | Run deterministic tests and permitted agent actions | Run events and raw outcomes |
| Evidence collection | Capture traces, logs, screenshots, network/console signals, and artifacts where appropriate | Linked evidence bundle |
| Result evaluation | Correlate outcomes, identify duplicates/flakiness, and assess evidence completeness | Findings with confidence and status |
| Human review | Confirm or reject findings and decide on escalation | Review decision and rationale |
| Quality feedback | Feed validated learning into requirements, risk, and test design | Updated coverage and follow-up work |

This lifecycle is a product model. A workflow is considered implemented only when its code, tests, operational behavior, and evidence support that claim.

## 5. Platform areas

### Developer Workspace
The dedicated engineering workspace for developers and QA engineers, exposed as one **Developer Workspace** entry under **Administration → Settings → Admin for developers**. Its shared workspace navigation contains Overview, QA Copilot, Agentic Testing, QA Intelligence, Test Runs & Evidence, and System & Agent Logs while preserving the existing child routes. It brings together project context, requirements, test activity, findings, and evidence without hiding execution details. This is the VERIDARIUM interface surface—not a fourth ecosystem product, not a pharmacy-operational module, and not an alternate system of record. Current frontend routes sit behind the authenticated application layout, whose client-side guard checks for an access token. The **Admin for developers** menu is currently visible to every authenticated user; no QA-specific role or sidebar permission filtering is implemented. The persisted user model currently has only an `is_superuser` flag, while the existing authorization dependency supports only the `admin` role; the convenience `role` property must not be mistaken for a full persisted pharmacy/QA role model. This is acceptable only while these pages remain non-sensitive status/workspace surfaces. Before exposing project data, runs, logs, or artifacts, define the QA permission model, filter navigation from server-provided effective permissions, and enforce user, tenant, and resource permissions independently in every API. Hiding a sidebar item is never an authorization control. Its current routes and implementation boundaries are documented in the [VERIDARIUM implementation guide](../ai/agentic-testing-demo.md).

The Developer Workspace navigation must display every approved label in full, without truncation or ellipsis. Long labels wrap naturally in the expanded sidebar, and menu rows expand vertically to fit their text. The collapsed icon-only mode retains accessible tooltips and nested-menu navigation.

### QA Copilot
An engineering assistant for requirement analysis, ambiguity detection, risk-oriented scenario proposals, test explanation, and evidence navigation. Suggestions remain reviewable; generated content is not automatically treated as an approved requirement or test oracle.

### Agentic Testing
A controlled orchestration capability that can plan and perform bounded test actions through approved adapters. Agents must use explicit tool contracts, allowlisted origins, scoped permissions, execution budgets, bounded retries, and structured result contracts. Agent reasoning is not itself proof that an action succeeded.

### QA Intelligence
A quality-analysis layer for grouping related findings, identifying duplicate or flaky tests, highlighting risk concentration, tracking regressions, and presenting trends. Confidence and evidence coverage should be visible; heuristic or model-generated classifications must remain distinguishable from deterministic test results.

### Test Runs & Evidence
A traceable record of execution plans, run status, test outcomes, artifacts, timestamps, relevant versions, and links to requirements and findings. Evidence should be sufficient for an engineer to inspect and, where possible, reproduce the result.

### System & Agent Logs
Operational visibility into orchestration, adapters, agent actions, retries, tool calls, and failures. Logs and telemetry must avoid secrets, credentials, patient information, and unnecessary sensitive payloads.

### Human Review
A first-class workflow for confirming defects, changing severity, accepting risk, recording false positives, and approving release-related decisions. AI does not assume engineering or release authority.

## 6. Evidence model

A quality finding should not be an isolated text statement. Where applicable, it should link to:

- the requirement, acceptance criterion, or risk that motivated the test;
- the scenario and its version;
- the execution run and environment metadata;
- deterministic assertion results and structured adapter outcomes;
- timestamps, logs, traces, screenshots, and other captured artifacts;
- the affected build, commit, application version, and relevant configuration;
- confidence, uncertainty, and evidence completeness;
- reviewer identity, decision, rationale, and follow-up action.

Evidence must be handled according to data classification and retention rules. Pharmaviyum Demo and evaluation workflows should use synthetic or properly de-identified data. Sensitive pharmacy or patient data must not leak into test artifacts, prompts, logs, or telemetry.

## 7. Relationship to Pharmaviyum

- **Pharmaviyum ERP** is the primary product and the reference pharmacy ERP implementation with integrated CRM capabilities.
- **Mortarium AI** is the integrated AI capability inside Pharmaviyum ERP for pharmacists and pharmacies.
- **VERIDARIUM** is the separate Quality Engineering platform used to engineer and validate the quality of the ERP, Mortarium AI, and their end-to-end workflows.

VERIDARIUM does not replace Pharmaviyum ERP, does not act as the pharmacist assistant, and does not make clinical or dispensing decisions. It validates software behavior and the evidence supporting engineering conclusions.

## 8. Current implementation boundary

The audited backend foundation currently consists of:

- Strict Pydantic scenario and browser-step contracts with a deliberately small action allowlist and an eight-step limit.
- Explicit origin-string allowlist validation.
- A side-effect-free LangGraph graph that validates scenarios and builds declarative execution plans; it does not launch a browser, call an LLM, persist runs, or dispatch work.
- Strict Pydantic step/run result contracts with deterministic verdict derivation.
- Focused backend unit tests for the scenario contracts, planning graph, origin checks, and result semantics.

A separate TypeScript Playwright adapter exists in the frontend E2E harness. It executes bounded plans against the local test application and attaches JSON results and failure evidence to CI artifacts. This is not a backend runner service, general network-egress control, persistent evidence registry, or durable run history.

The following are **not implemented as backend VERIDARIUM services**: FastAPI Run API, durable run/attempt/step persistence, dedicated queue and worker, server-to-runner execution bridge, isolated browser runtime with enforced egress policy, persistent evidence registry, project-scoped QA RBAC, append-only human-review workflow, and complete run-lifecycle OpenTelemetry instrumentation. CI artifact retention must not be described as application-level evidence storage. Product principles and target architecture must not be described as implemented services.

The Developer Workspace is currently an authenticated UI surface. QA-specific server authorization is not implemented; hiding navigation is not a security boundary. Do not expose sensitive project, run, log, or evidence data until every API and worker operation enforces server-side project permissions.

See the [VERIDARIUM backend implementation audit](./VERIDARIUM_BACKEND_AUDIT_2026-11-29.md), [Run API architecture](./VERIDARIUM_RUN_API_ARCHITECTURE.md), and [Execution Acceptance Matrix](./VERIDARIUM_EXECUTION_ACCEPTANCE_MATRIX.md) for verified status and delivery gates.

A passing test run is evidence for the tested scope and environment; it is not blanket proof of system quality, clinical validity, security certification, or production readiness.

## 9. Quality outcome

VERIDARIUM aims to make quality work explainable and actionable:

**Requirements → Risks → Scenarios → Controlled execution → Evidence → Evaluation → Human review → Quality feedback**

The platform's success is measured not by the number of tests or agent actions alone, but by the reliability of findings, reproducibility of results, traceability of evidence, reduction of unresolved risk, and the quality of engineering decisions.

## Related documentation

- [Brand philosophy](../ai/VERIDARIUM_BRAND_PHILOSOPHY.md)
- [Product ecosystem](../PRODUCT_ECOSYSTEM_OVERVIEW.md)
- [Agentic Testing implementation guide](../ai/agentic-testing-demo.md)
- [Run API & Evidence architecture — proposed, not implemented](./VERIDARIUM_RUN_API_ARCHITECTURE.md)
- [Documentation index](../README.md)

## 10. Execution acceptance and implementation boundary

The proposed Run API, durable run history, isolated browser worker, persistent evidence registry, QA project authorization and human-review workflow must be delivered as independently verifiable milestones. The [VERIDARIUM Execution Acceptance Matrix](./VERIDARIUM_EXECUTION_ACCEPTANCE_MATRIX.md) defines the positive, negative, security, recovery and operational acceptance criteria.

The current foundation (LangGraph validation/planning, strict scenario contracts, deterministic result derivation and CI-based Playwright E2E) must not be represented as a complete agentic execution service. The first backend increment remains non-production and synthetic-data-only. Deterministic runner observations and assertions—not an LLM summary—remain authoritative for the test verdict.
