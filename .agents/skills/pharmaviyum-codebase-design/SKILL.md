---
name: pharmaviyum-codebase-design
description: Design or reshape Pharmaviyum modules, interfaces, seams, ownership and dependencies. Use before non-trivial backend, AI, data-access or cross-layer architectural changes, or when a module is difficult to test or understand.
---

# Pharmaviyum Codebase Design

## Mission

Improve architecture by placing behavior in cohesive, appropriately deep modules with small, explicit interfaces. Optimize for caller leverage, change locality, testability, and clear domain ownership—not for folder aesthetics, abstraction count, or line-count metrics.

This skill adapts the deep-module and seam vocabulary popularized by Matt Pocock's engineering skills. It is a Pharmaviyum-specific policy and must be applied with the repository's modular-monolith architecture and domain contracts.

## Required context

Read the repository-root `AGENTS.md`, [Engineering Handbook](../../../docs/ENGINEERING_HANDBOOK.md), [Repository Structure](../../../docs/architecture/repository-structure.md), relevant ADRs, and the owning domain's implementation/tests. For Mortarium AI, also read the AI guidelines and architecture documents referenced by `pharmaviyum-ai-engineering`.

Use the current code, manifests, tests, and accepted ADRs as evidence. Do not infer architecture from directory names alone.

## Shared vocabulary

Use these terms consistently:

- **Module**: a unit with an interface and an implementation; it may be a function, class, package, or vertical slice.
- **Interface**: everything a caller must know to use a module correctly: inputs, outputs, invariants, ordering, errors, configuration, side effects, and performance constraints.
- **Implementation**: internal behavior hidden behind the interface.
- **Depth**: the amount of useful behavior callers receive per unit of interface they must understand.
- **Seam**: the location where behavior can be changed or substituted without rewriting callers.
- **Adapter**: a concrete implementation that fulfills an interface at a seam.
- **Leverage**: the capability provided to callers through a stable interface.
- **Locality**: the degree to which related behavior, changes, and verification remain concentrated in one place.

Avoid using "service", "component", "API", or "boundary" as substitutes when the more precise term above is intended. Keep established Pharmaviyum domain terms and DDD bounded-context terminology intact.

## Design procedure

### 1. Establish the current shape

Before proposing a refactor:

1. Identify the domain owner and the module's callers.
2. Trace the real execution path across API, application/domain logic, persistence, events, workers, AI orchestration, and frontend contract as applicable.
3. Identify the current interface, invariants, side effects, and failure modes.
4. Find duplicate rules, pass-through layers, cyclic dependencies, scattered transaction ownership, and tests that reach into internals.
5. Separate observed problems from preferences. A large file or unfamiliar pattern is not automatically an architectural defect.

### 2. Define the seam

Write down:

- The behavior the module owns.
- The callers and their actual needs.
- The smallest stable interface that can support those needs.
- Invariants and error behavior the interface promises.
- Which dependencies vary and therefore justify an adapter.
- Which implementation details should remain private.

Prefer one real adapter over a speculative plugin system. A seam is justified by an actual variation, isolation need, or independently meaningful contract—not by the possibility that a second implementation might exist someday.

### 3. Deepen rather than layer

Ask:

- Can callers express their intent with fewer concepts and less orchestration?
- Can validation, policy, or workflow behavior move behind the owning interface?
- Are callers duplicating decisions that belong in one domain module?
- Does a proposed wrapper merely forward arguments and results?
- Would deleting the module remove complexity, or would the complexity spread across callers?
- Can internal implementation seams remain private while tests exercise the public interface?

Prefer deleting unnecessary indirection over adding another abstraction. Avoid speculative generality, generic repositories with no domain value, pass-through services, and abstraction layers that make tracing harder.

### 4. Preserve Pharmaviyum architecture

- Keep the modular monolith unless measured operational or scaling requirements and an accepted ADR justify another topology.
- Backend modules belong under `src/pharmaviyum/`; do not invent a parallel top-level `app/` or `backend/` package.
- Keep domain ownership explicit. Cross-domain writes must use the owning domain's supported interface and transaction contract.
- PostgreSQL remains the durable source of truth for business transactions.
- Redis is a cache/coordination mechanism, not an alternate system of record.
- Preserve pharmacy/tenant and patient authorization at server-side application seams.
- Keep POS, dispensing, inventory, FEFO, batch/expiry, receiving, procurement, and financial invariants in their owning domain modules.
- Keep Mortarium AI a decision-support capability. ERP policy and services remain authoritative for permissions, calculations, inventory, dispensing, and durable business records.
- Do not move logic across backend/frontend or AI/ERP ownership boundaries merely to simplify one file.

### 5. Validate the design

Before implementation, present a concise design note for non-trivial changes:

- Current module and problem evidence.
- Proposed owner and interface.
- Seam and adapters.
- Invariants preserved.
- Expected leverage/locality improvement.
- Alternatives rejected and why.
- Tests that exercise the interface.

For low-risk local changes, this note can be brief. Ask the user to choose only when materially different designs affect product behavior, data contracts, security, or long-term architecture. Do not interrupt routine implementation for cosmetic choices.

Use the companion `pharmaviyum-tdd` skill to test the public seam. After implementation, use `pharmaviyum-code-review` to inspect both design standards and requirement fit.

## Completion criteria

A design is successful when callers depend on a clear, stable interface; ownership and invariants are explicit; complexity is localized; no speculative infrastructure was introduced; and tests verify behavior through the intended seam.

Document accepted long-lived decisions in an ADR. Update canonical English documentation and its maintained Russian companion in the same change. Never claim a target architecture is implemented until code and tests demonstrate it.
