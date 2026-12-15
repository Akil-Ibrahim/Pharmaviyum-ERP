---
name: pharmaviyum-tdd
description: Implement or fix Pharmaviyum behavior with test-driven development. Use for backend, database, API, pharmacy workflows, Mortarium AI, and regression fixes where a meaningful test seam exists.
---

# Pharmaviyum Test-Driven Development

## Mission

Use a disciplined red → green → refactor feedback loop to produce tests that protect observable behavior and Pharmaviyum's domain/security invariants. Tests are executable specifications, not coverage decoration.

This skill adapts the TDD workflow from Matt Pocock's engineering skills to Pharmaviyum's Python/FastAPI/pytest and Mortarium AI stack.

## Required context

Read root `AGENTS.md`, the relevant domain/AI/frontend-local instructions, the owning module, existing tests, accepted ADRs, and relevant API/domain contracts. Check `pyproject.toml` and `uv.lock` before using test tooling or dependency APIs.

For domain terminology, use the relevant glossary/architecture docs where present. For architecture questions about the interface or seam, consult `pharmaviyum-codebase-design`.

## What a good test proves

A good test:

- Observes externally meaningful behavior through a public interface or a deliberately chosen internal seam.
- Names the capability or invariant, not the implementation detail.
- Has an expected result derived independently from the implementation (domain rule, contract, known example, or explicit fixture).
- Fails for the regression it is intended to catch.
- Avoids coupling to private helpers, incidental call order, or mock-only behavior.
- Is deterministic and isolated from real Production systems and data.

Unit tests may cover internal pure logic when that is the most appropriate seam. Integration and contract tests must cross the real boundary they claim to validate. Do not apply "public interface only" so rigidly that critical transaction, authorization, or isolation behavior remains untested.

## Agree the test seam proportionally to risk

Before writing tests for a material or high-risk change, identify the seam and state what it catches and what it cannot catch.

- For routine, low-risk changes with an obvious existing seam, proceed without an unnecessary confirmation round-trip.
- For materially different interface choices, unclear ownership, or high-risk changes to authentication, tenant/patient isolation, inventory, dispensing, money, migrations, or AI tool authorization, explain the proposed seam and ask for confirmation when the choice affects the contract.
- If the user has already approved the implementation scope and the seam is dictated by an existing contract, proceed and record the rationale.

## Red → green → refactor

### 1. Red: write one meaningful failing test

- Choose one behavior slice at a time.
- Write the smallest test that expresses the required behavior at the chosen seam.
- Run it and confirm it fails for the expected reason.
- If it fails during setup or for an unrelated error, fix the test setup; do not count that as a valid red.
- Avoid writing a large batch of speculative tests before learning from implementation.

### 2. Green: implement the smallest correct change

- Add only the behavior needed to pass the current test.
- Preserve existing interfaces unless the change explicitly requires a contract update.
- Do not weaken assertions, skip tests, or add broad fallback behavior to force green.
- Keep transaction ownership and authorization in the correct application/domain layer.

### 3. Refactor: improve structure without changing behavior

- Refactor only after the relevant tests pass.
- Keep refactoring focused and behavior-preserving.
- Re-run affected tests after each meaningful structural change.
- Use `pharmaviyum-codebase-design` if the refactor changes module depth, interface, or seam placement.

Repeat the loop for the next vertical slice.

## Test anti-patterns

Reject or challenge:

- **Implementation-coupled tests**: assertions against private methods or incidental collaborator calls when observable behavior is available.
- **Tautological tests**: expected values calculated using the same logic as the code under test.
- **Mock drift**: mocks that return impossible values or behavior inconsistent with real dependency contracts.
- **Horizontal test batching**: writing many tests for imagined behavior before implementing and learning from one vertical slice.
- **Happy-path-only coverage**: no negative, boundary, authorization, concurrency, or failure tests for risky workflows.
- **Over-mocking**: replacing the very database, authorization, serialization, or tool boundary the test claims to verify.
- **False integration tests**: a test using mocks but reported as exercising real PostgreSQL, Redis, an LLM provider, or external infrastructure.
- **Coverage theater**: tests that execute lines without asserting meaningful behavior.

## Pharmaviyum-specific coverage

Choose tests according to the affected behavior:

- API: request/response schema, status/error contract, authentication, authorization, pagination, and generated OpenAPI/client compatibility.
- Database: constraints, transaction rollback, concurrent updates, migration compatibility, and durable persistence.
- Pharmacy operations: stock invariants, batch/expiry, FEFO, receiving, POS/dispensing, audit attribution, Decimal-safe money, idempotency, and reconciliation.
- Tenant/patient scope: cross-tenant and cross-patient negative cases; never rely only on frontend filtering.
- Redis/Celery: TTL, cache invalidation, retry behavior, duplicate delivery, idempotency, and failure recovery.
- Mortarium AI: scoped retrieval, patient/session transitions, citation provenance, structured output, prompt-injection handling, authorized tools, streaming/non-streaming parity, bounded execution, and safe abstention.
- AI evaluations: label whether results are deterministic fixtures, recorded provider responses, or live model/judge evaluations. Do not describe mocked tests as model-quality evidence.

Use synthetic or explicitly approved de-identified data. Never use live Production data or write-load tests against public/Production endpoints.

## Repository verification

Use focused tests first, then the relevant configured checks. From the repository root, the established backend checks include:

```bash
uv run --locked pytest <focused-test-path>
uv run --locked ruff check src/ tests/
uv run --locked black --check src/ tests/
uv run --locked isort --check-only --diff --profile black src/ tests/
uv run --locked mypy --explicit-package-bases src/pharmaviyum/
uv run --locked pytest
```

Run only commands relevant to the change and available in the current environment. Do not install dependencies, update lockfiles, contact paid providers, mutate remote services, or deploy unless the task explicitly authorizes that action.

Report each check as **passed**, **failed**, **skipped**, **not run**, or **not applicable**. Include exact commands and relevant output summaries. Never claim a test passed unless it was run and observed.

## Completion criteria

- The intended test seam is clear.
- A valid red was observed before implementation when practical.
- The smallest implementation passes the test.
- Negative/failure-path tests are added in proportion to risk.
- Relevant regression and focused checks pass.
- Documentation and API/client contracts are updated when changed.
- Remaining unverified behavior is explicitly reported.
