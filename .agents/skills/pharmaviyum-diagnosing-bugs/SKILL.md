---
name: pharmaviyum-diagnosing-bugs
description: Diagnose difficult Pharmaviyum backend, frontend, database, deployment, or Mortarium AI defects and performance regressions. Use when behavior fails, is inconsistent, slow, flaky, or differs between environments.
---

# Pharmaviyum Diagnosing Bugs

## Mission

Find the cause of a reported defect through a reproducible feedback loop, not intuition-driven code changes. Build a test or harness that detects the user's exact symptom, minimize the reproduction, test falsifiable hypotheses, instrument narrowly, fix the cause, and preserve a regression check.

This adapts the phased debugging discipline in Matt Pocock's engineering skills to Pharmaviyum's privacy, environment, and production-safety constraints.

## Mandatory safety

- Read root `AGENTS.md`, relevant local instructions, domain/AI architecture, ADRs, and the affected code/tests.
- Redact credentials, tokens, connection strings, patient/customer data, tenant identifiers, and private host details from all logs, commands, screenshots, traces, and reports.
- Never ask the user to paste secrets. Use environment-variable references or approved secret managers; show only redacted evidence.
- Do not run write-load tests against public or Production endpoints.
- Do not access live Production data, trigger deployments, change cloud settings, execute destructive database operations, or run migrations against live systems without explicit approval for that exact action.
- Treat Demo and Production as separate environments. FastAPI Cloud is Demo-only; Production uses approved Pharmacy Edge/Ansible procedures.
- If the available evidence cannot safely reproduce the defect, state the limitation and request a redacted artifact or approved test environment rather than guessing.

## Phase 1 — Build a red-capable feedback loop

This is the most important phase. Create a tight signal that fails on the user's exact symptom and can pass when the cause is fixed.

Choose the safest, narrowest suitable option:

1. A failing pytest/Vitest/Playwright regression test at the relevant seam.
2. A local HTTP request against a development server with synthetic fixtures.
3. A deterministic CLI/script invocation with a known expected output.
4. A Playwright browser flow asserting DOM, console, and network behavior.
5. A redacted captured request/response/event replayed locally.
6. A minimal harness with controlled dependencies.
7. A property/stress loop using synthetic data for nondeterministic behavior.
8. A version/configuration comparison or git bisect harness.

Tighten the loop: make it fast, deterministic, isolated, and specific to the symptom. A generic "server starts" or "request does not crash" check is not enough when the reported bug is an incorrect business result, authorization leak, stale cache, broken citation, or performance regression.

Do not proceed to root-cause hypotheses until a credible feedback loop exists, unless the environment makes reproduction impossible. If so, record exactly what is missing and why.

## Phase 2 — Reproduce and minimize

- Run the feedback loop and confirm it reproduces the same failure the user reported.
- Capture the symptom, environment, exact revision, and relevant sanitized configuration.
- Repeat enough times to understand flaky behavior.
- Reduce inputs, callers, state, configuration, and steps one at a time.
- Keep only the elements required to reproduce the defect.

Do not mistake a nearby exception or unrelated setup failure for the reported bug.

## Phase 3 — Form falsifiable hypotheses

Generate 3–5 ranked hypotheses before changing code. Each must include a prediction that can be tested.

Example structure:

"If hypothesis X is correct, changing or observing Y should make the symptom disappear; observing Z would disprove it."

Consider recent commits, configuration drift, concurrency, transaction isolation, dependency/version mismatch, cache state, provider behavior, tenant/patient context propagation, and deployment/runtime differences as appropriate.

Present the ranked hypotheses when the cause is ambiguous or domain knowledge could change prioritization. Do not block routine diagnosis if the user is unavailable; continue with the stated ranking and clearly label assumptions.

## Phase 4 — Instrument one variable at a time

- Prefer debugger/REPL inspection or a targeted test over broad logging.
- Add temporary structured logs only at boundaries that distinguish hypotheses.
- Give temporary diagnostics a unique marker, such as `[DIAG-<short-id>]`, and remove them before completion.
- Never log prompts, retrieved clinical text, patient records, secrets, authorization headers, or unredacted tenant/user identifiers.
- For performance issues, establish a baseline and use a profiler, query plan, tracing span, or timing harness. Do not optimize based on intuition alone.
- Avoid high-cardinality metric labels and sensitive telemetry.

## Phase 5 — Fix and preserve the regression

- Identify the owning module and correct seam before changing code.
- Add a regression test at the seam that reproduces the real failure path.
- Confirm the regression test fails before the fix when practical.
- Apply the smallest root-cause correction; avoid unrelated refactoring.
- Confirm the regression test passes and rerun the original, unminimized feedback loop.
- For a design flaw that prevents a meaningful regression test, document the missing seam and consult `pharmaviyum-codebase-design` rather than adding a misleading test.

## Phase 6 — Cleanup and verify

Before declaring the defect resolved:

- Re-run the original feedback loop.
- Run the regression test and relevant focused suite.
- Remove temporary logs, markers, harnesses, fixtures, and prototypes unless intentionally retained as tests or documented tooling.
- Check for leaked secrets or sensitive artifacts.
- Inspect the final diff for unrelated changes.
- Update the relevant runbook/architecture doc when the operational diagnosis changes durable knowledge.
- Record the root cause and the evidence that distinguishes it from rejected hypotheses.

## Pharmaviyum-specific diagnostic dimensions

Check the appropriate dimensions rather than assuming all failures are code defects:

- **API/auth:** request identity, dependency wiring, authorization scope, error serialization, middleware order.
- **Database:** actual database URL source (without revealing it), driver compatibility, pool lifecycle, transaction boundaries, migration state, query plan, locks.
- **Redis/Celery:** connection behavior, TTL, key scope, retries, duplicate delivery, worker configuration, task idempotency.
- **Inventory/financial:** concurrent writes, Decimal handling, row locking, unique constraints, stock ledger, rollback and reconciliation.
- **Mortarium AI:** model/provider selection, response block normalization, token limits, graph state, checkpoint/session scope, retrieval filters, citations, prompt injection, tool authorization, timeouts and fallback behavior.
- **Frontend/API contract:** generated client version, OpenAPI drift, browser network response, cache invalidation, stale state.
- **Deployment:** exact commit/version, environment-specific configuration, startup/readiness evidence, runtime logs, and Demo-versus-Production separation.

## Completion report

State:

1. Exact symptom and reproduction command/test.
2. Environment and revision (no secrets).
3. Minimized reproduction.
4. Ranked hypotheses and the confirmed root cause.
5. Files changed and why.
6. Regression test and all checks actually run.
7. Checks not run and why.
8. Residual risk and any operator approval still required.

Use **resolved** only when the original symptom no longer reproduces and the regression check passes in the tested environment. Otherwise use **mitigated**, **not reproduced**, or **unverified**.
