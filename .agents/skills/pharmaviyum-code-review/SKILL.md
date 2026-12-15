---
name: pharmaviyum-code-review
description: Review a Pharmaviyum branch, pull request, commit range, or working diff for requirement correctness, engineering standards, security, architecture, and regression risk. Use before proposing merge or declaring a material change complete.
---

# Pharmaviyum Code Review

## Mission

Review changes independently along two axes:

1. **Standards** — does the change follow repository rules, architecture, security requirements, and maintainability standards?
2. **Specification** — does the change correctly and completely implement the requested behavior without scope creep?

Keep findings on the two axes distinct. A change can follow every convention and still implement the wrong behavior; it can also satisfy a request while violating an important engineering rule.

This adapts the two-axis review model in Matt Pocock's engineering skills. It does not assume that parallel subagents are available; when they are, use independent contexts. Otherwise perform separate passes without letting one substitute for the other.

## Review inputs and fixed point

Before reviewing:

1. Identify the exact base commit/branch/tag and the head commit or working tree.
2. Confirm both references resolve and the diff is non-empty.
3. Include tracked changes and relevant untracked files.
4. Read the originating request/spec/issue and identify acceptance criteria.
5. If no spec exists, state that the Specification axis is limited to the user's request and available acceptance evidence.
6. Read root `AGENTS.md`, relevant local instructions, coding standards, ADRs, domain contracts, security requirements, and relevant tests.
7. Verify the current branch and repository state; never assume the review target from an old conversation.

Do not review a moving target silently. Pin the exact head SHA and report it.

## Axis A — Standards

Inspect the diff for:

- Repository instructions and actual code conventions.
- Correct module ownership, dependency direction, interface depth, and seam placement.
- Type safety, error handling, resource lifecycle, async correctness, and transaction boundaries.
- Authentication, authorization, tenant/patient isolation, input validation, secrets, and privacy.
- Data integrity, idempotency, auditability, migrations, retries, and concurrency.
- API/OpenAPI and generated frontend-client compatibility.
- Test quality: public behavior, independent expectations, deterministic fixtures, failure paths, and realistic mocks.
- Observability, performance evidence, operational recovery, and documentation accuracy.
- Unnecessary abstractions and common maintainability smells.

Use code smells as review heuristics, not automatic violations: unclear naming, duplication, feature envy, repeated data groups, primitive obsession, repeated conditionals, scattered changes, divergent responsibilities, speculative generality, long navigation chains, pass-through middle layers, and inheritance that does not fit. A documented repository standard overrides a generic heuristic. Report a smell as a judgement call unless it directly violates a project requirement.

Do not report lint/type/test failures as findings if the configured tool already reports them; instead include the tool result. Do not suppress genuine findings because CI is green.

## Axis B — Specification

For each acceptance criterion, classify it as:

- **Implemented and evidenced**
- **Partially implemented**
- **Missing**
- **Implemented but incorrect**
- **Not verifiable from the available diff/evidence**

Also identify:

- Behavior added that was not requested (scope creep).
- Edge cases or failure paths omitted from the spec implementation.
- Changes to user-visible behavior or contracts that were not documented.
- Mismatches between implementation, tests, and docs.

Quote or reference the exact requirement and relevant file/line/hunk where possible.

## Risk-based Pharmaviyum checks

Escalate findings affecting:

- AuthN/AuthZ, RBAC, tenant or patient isolation.
- POS, dispensing, inventory, FEFO, batch/expiry, receiving, procurement, or money.
- PostgreSQL transactions, migrations, durable events, Redis/Celery retries and idempotency.
- Mortarium AI retrieval, patient-scoped memory/checkpoints, prompt injection, MCP/tool authorization, citations, provider fallback, or sensitive telemetry.
- Demo/Production separation, release workflows, Ansible automation, credentials, and destructive operations.

A frontend-only check is insufficient for backend authorization. A retrieval filter alone is insufficient evidence of end-to-end patient isolation. A green unit test is insufficient evidence of migration safety or Production readiness.

## Finding format and severity

Report only actionable findings. Each finding includes:

- Severity: **Critical**, **High**, **Medium**, or **Low**.
- Axis: Standards or Specification.
- File and line/hunk.
- Concrete failure mode and impact.
- Why the current implementation permits it.
- Minimal corrective action.
- Evidence or test needed to verify the fix.

Do not invent line numbers. If evidence is incomplete, say so.

Separate confirmed defects from questions and recommendations. Do not inflate stylistic preferences into blockers.

## Review execution

- Review the full diff, not just the summary.
- Inspect surrounding code where necessary to understand call paths and contracts.
- Prefer independent Standards and Specification passes; if using subagents, give each the same pinned diff but different review briefs.
- Run relevant checks only when authorized and safe. Do not run deployments, migrations against live systems, destructive commands, or external write actions as part of review.
- Re-check the exact head SHA after review if the branch could have changed.
- Never auto-fix findings during the review pass. Present findings first, then make corrections in a separate implementation pass when authorized.

## Output

Use this structure:

### Review target
Base, head SHA, changed files, and spec source.

### Standards
Findings ordered by severity; state "No findings" only when the diff was fully inspected.

### Specification
Acceptance-criteria status, missing/partial behavior, incorrect behavior, and scope creep.

### Verification
Commands actually run and their observed outcomes. Distinguish not run from passed.

### Residual risk
Unknowns, unverified environments, migration/release concerns, and required human approvals.

End with a merge recommendation: **Block**, **Request changes**, **Approve with follow-up**, or **No blocking findings identified**. A recommendation is not a merge action.
