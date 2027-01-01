# VERIDARIUM: Lean Quality Engineering Module

**Status:** Proposed architecture decision  
**Scope:** ESSENTYS platform integration  
**Decision:** Keep VERIDARIUM as a compact, evidence-driven Quality Engineering module in ESSENTYS. Do not build a second general-purpose QA management platform.

## 1. Context

ESSENTYS needs reliable, repeatable evidence that Pharmaviyum ERP releases and infrastructure changes meet defined quality and deployment requirements. QA engineers already use established tools for source control, test automation, issue tracking, and CI/CD. Recreating those products would add operational cost without improving product quality.

VERIDARIUM should connect these existing capabilities and present the quality evidence needed by engineering and operations.

## 2. Product boundary

- **ESSENTYS** owns the platform shell, identity integration, authorization, navigation, infrastructure inventory, deployment orchestration, and operational audit.
- **VERIDARIUM** owns the quality-evidence view: test execution records, normalized results, evidence references, quality policies, and release-readiness evaluation.
- **Ansible** remains the infrastructure provisioning and configuration engine. VERIDARIUM does not execute deployments.
- **CI/CD runners and existing test frameworks** execute tests. VERIDARIUM coordinates or consumes their results; it does not replace Playwright, pytest, API test tools, or CI.
- **Pharmaviyum ERP** remains independently deployable and must not require VERIDARIUM at runtime.

VERIDARIUM is integrated into ESSENTYS navigation and access control, while retaining a bounded domain/API and independently evolvable implementation. Integration does not require a separate product deployment on every pharmacy server or workstation.

## 3. MVP capabilities

1. **Quality overview** — recent runs, pass/fail/blocked counts, trends, and release status, calculated from persisted run data.
2. **Test runs** — run identity, commit/release, environment, suite, timestamps, executor, status, and links to the originating CI job.
3. **Evidence** — links or references to logs, reports, screenshots, and artifacts stored by the originating systems. Avoid copying large artifacts unless retention or access requirements justify it.
4. **Quality gates** — versioned, deterministic policies for required checks, thresholds, and explicit blocked/waived outcomes.
5. **Release validation** — a read-only verdict consumed by ESSENTYS before an authorized deployment request proceeds.
6. **Audit trail** — who initiated, approved, waived, or changed a quality policy, with timestamps and reasons.

### Explicitly out of scope for MVP

- A replacement for Jira, GitHub Issues, TestRail, or other defect/test-case management products.
- A proprietary test automation framework or test scripting language.
- Autonomous multi-agent orchestration.
- Predictive quality scoring or opaque AI-generated pass/fail decisions.
- Direct SSH, arbitrary shell execution, or deployment credentials in the VERIDARIUM UI/API.
- Installation of the VERIDARIUM engine on pharmacy workstations or ordinary pharmacy servers.

Defect details should link to the existing issue tracker. Test case authoring can remain in the repository or existing test management system until a demonstrated gap justifies a native feature.

## 4. Human-led, evidence-driven operation

The QA engineer remains accountable for test scope, test design, triage, and release recommendation. Automation executes repeatable checks. AI assistance may summarize failures, suggest test coverage, and help investigate likely causes, but it is advisory only.

A quality verdict must be produced by deterministic, versioned policy evaluation over attributable test results and evidence. An LLM must never independently turn a failed, missing, stale, or ambiguous check into PASS.

Use explicit states such as:

- `PASS` — every required check completed and satisfied policy.
- `FAIL` — at least one required check completed and failed policy.
- `BLOCKED` — required evidence is missing, stale, invalid, or could not be evaluated.
- `WAIVED` — an authorized human exception exists with a reason, scope, and expiry; it must remain visible and auditable.

A missing result is not a pass. A waived check must not be silently represented as passed.

## 5. Integration flow

```text
Developer change
      |
      v
Existing CI/CD pipeline
      |
      +--> pytest / Playwright / API and other approved checks
      |
      v
VERIDARIUM result ingestion
      |
      v
Evidence normalization + deterministic Quality Gate
      |
      +--> QA engineer reviews runs, failures, and evidence
      |
      v
Release quality verdict
      |
      v
ESSENTYS deployment policy
      |
      v
Protected Ansible runner (only after required approvals)
      |
      v
Pharmacy infrastructure
```

VERIDARIUM reports quality status; ESSENTYS enforces deployment authorization. A PASS is necessary only where policy requires it and is never sufficient by itself to authorize production deployment. ESSENTYS must still enforce RBAC, target scope, approval/change reference, artifact identity, and protected-runner controls.

## 6. Data and security principles

- Reuse the repository's established persistence, migrations, authentication, and observability patterns where appropriate. Do not introduce a second database or identity provider without a documented isolation requirement.
- Keep a stable run ID and immutable references to commit, artifact digest, environment, test suite/version, policy version, and source CI execution.
- Treat ingested CI output, test logs, screenshots, and AI-generated summaries as untrusted input. Sanitize rendered content and redact secrets and personal or pharmacy-sensitive data.
- Store large evidence in the existing approved artifact/object store where available; persist metadata and access-controlled references.
- Enforce server-side authorization and tenant/site/environment scope. The UI is not a security boundary.
- Do not expose deployment secrets to VERIDARIUM. It has no direct production deployment capability.
- Record policy changes, waivers, and verdict evaluation inputs so a verdict can be reproduced and audited.

## 7. Minimal navigation

Expose VERIDARIUM as one section in ESSENTYS navigation:

- **Overview**
- **Development Feedback**
- **QA Feedback**
- **Installation Feedback**
- **Evidence & Reports**
- **Quality Policies**

Integrations and audit can be placed under existing ESSENTYS administration/operations sections where practical. Avoid a large bespoke sidebar and duplicate settings pages.

## 8. Delivery sequence

**Phase 1 — Read and report**
- Identify the actual test frameworks and CI workflows already in use.
- Ingest run metadata and status from one existing pipeline.
- Display run history and link to source logs/artifacts.
- No deployment blocking.

**Phase 2 — Deterministic quality gates**
- Define versioned policy schema and required-check semantics.
- Evaluate PASS / FAIL / BLOCKED / WAIVED.
- Add QA review and auditable waiver flow.
- Test policy behavior with unit and integration tests.

**Phase 3 — ESSENTYS deployment integration**
- Expose a read-only, authenticated quality verdict for a specific immutable release/artifact and target scope.
- Make ESSENTYS deployment policy consume that verdict.
- Keep human approval and protected Ansible execution separate from quality evaluation.

**Phase 4 — Optional AI assistance**
- Add failure summarization and test suggestions only after reliable evidence ingestion.
- Label generated content as advisory and link it to source evidence.
- Do not grant AI agents deployment permissions.

## 9. Acceptance criteria

- A QA engineer can locate a release's test runs and open the originating evidence without switching through multiple bespoke VERIDARIUM subsystems.
- Every verdict is reproducible from identified run records and a versioned policy.
- Missing or stale required evidence yields BLOCKED, never PASS.
- Waivers require authorized human action, a reason, and an audit record.
- ESSENTYS independently enforces deployment authorization and approvals.
- No VERIDARIUM service is required on pharmacy workstations.
- Existing test frameworks, CI/CD, and issue tracking remain the systems of execution/record where they already meet the need.

## 10. Decision summary

Build the smallest useful VERIDARIUM: a quality evidence and policy layer embedded in ESSENTYS. Integrate existing engineering tools; do not recreate them. Expand only when a measured workflow gap cannot be addressed cleanly by those tools.


## 11. Three engineering feedback workflows and Dashboard

The VERIDARIUM Dashboard is a compact engineering feedback surface, not a separate QA management suite. It serves three engineering workflows through role-appropriate views over one evidence, validation, and policy model.

### Development Feedback

For software engineers (developers), this view turns existing development and CI signals into actionable feedback. It should present:
- pull request and commit context, build and static-analysis results, automated test outcomes, and links to the originating CI jobs;
- changed component/release context and relevant regression signals;
- failed quality checks, concise sanitized diagnostics, and evidence references;
- traceability from a feedback item to repository, commit, pull request, build, test run, and release artifact where those identifiers are available.

VERIDARIUM consumes results from source-control and CI systems; it does not host source code, review code, run builds, or replace pull-request review and CI tooling. Developer feedback is technical feedback about changes and artifacts, not an assessment of individual employee performance.

### QA Feedback

- Show test runs, suite and release context, pass/fail/blocked outcomes, regression signals, and links to source CI evidence.
- Make failures actionable by showing the failed check, relevant sanitized output, environment, commit/artifact identity, and originating job.
- Link defects to the existing issue tracker instead of introducing a duplicate defect tracker.

### Installation Feedback

- Show the Ansible operation reference and immutable deployment context: target site/node scope, release/artifact digest, inventory/profile revision, playbook revision, and execution result.
- Present post-deployment validation checks such as required service state, database connectivity, migration status, API readiness, and version/profile alignment where applicable to the target profile.
- Distinguish Ansible execution success from application readiness. A successful playbook run alone is not proof that the installed ERP is healthy.
- Return actionable failures and evidence references to the installation engineer. VERIDARIUM must not run shell commands, connect to hosts over SSH, or modify infrastructure.

### Dashboard information architecture

Keep the navigation small and consistent:
- **Overview** — separate development, QA, and installation feedback summaries, status counts, and items requiring attention.
- **Development Feedback** — PR/commit/build/test feedback, code-quality checks, regressions, and source evidence.
- **QA Feedback** — test runs, regression outcomes, release context, and defect links.
- **Installation Feedback** — deployment-linked validation results, target profile, failed checks, and remediation guidance.
- **Evidence & Reports** — source-linked logs, reports, artifacts, and audit context.
- **Quality Policies** — versioned rules and authorized waivers (administrative access only).

The Dashboard must preserve workflow-specific status semantics and metrics. Do not combine development, QA, and installation counts into a misleading single pass rate. Every displayed status must link to its source record and evidence.

### Integration boundary

Source-control and CI systems provide development feedback; CI/test systems provide QA results; ESSENTYS/Ansible provides deployment operation metadata and post-deployment validation results. All producers use authenticated, scoped ingestion. VERIDARIUM evaluates only configured checks and records evidence. ESSENTYS remains responsible for orchestration, target authorization, approvals, and deployment execution. Post-deployment checks use approved health/readiness interfaces or a protected runner; never browser-originated SSH or arbitrary commands.

### Acceptance criteria for the three workflows

- A software engineer can trace a feedback item to its PR/commit, build or test execution, failed check, and supporting evidence.
- A QA engineer can identify a failing test, its release/commit, originating CI job, and supporting evidence.
- An installation engineer can identify the deployment operation, target profile, failed post-deployment check, and supporting evidence.
- An Ansible success is not automatically displayed as application-ready or quality PASS.
- Missing required evidence produces BLOCKED, not PASS.
- Dashboard views are permission-scoped; sensitive logs and pharmacy data are redacted or access-controlled.
- Development, QA, and installation metrics remain separate and traceable to their source records.
