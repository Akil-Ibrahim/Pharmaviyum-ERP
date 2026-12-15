# Engineering Document Template

[Русская версия](./ENGINEERING_DOCUMENT_TEMPLATE.ru.md)

> Copy this file when creating a substantial engineering document. Remove instructional text and sections that do not apply. Do not fill gaps with assumptions.

## Document control

| Field | Value |
|---|---|
| Status | Draft / Proposed / Accepted / Implemented / Historical / Superseded |
| Owner | Team or accountable role |
| Last reviewed | YYYY-MM-DD |
| Applies to | Repository, component, environment, release or site |
| Canonical language | English |
| Companion | Relative link to the Russian version, if maintained |
| Related issue / ADR | Links or `N/A` |

## 1. Summary

State the decision, behavior, finding or procedure in 2–5 sentences. Lead with the outcome, not the history.

## 2. Purpose and scope

### In scope
- Explicitly list what this document defines or verifies.

### Out of scope
- Explicitly list adjacent topics this document does not define.

### Audience and prerequisites
- Intended reader and required access, knowledge or tooling.

## 3. Context

Explain the problem and why the document is needed. Include only context that changes the decision or procedure.

## 4. Current state and evidence

Separate observed facts from interpretation.

| Claim / capability | Status | Evidence (path, test, commit, report) | Limitations |
|---|---|---|---|
| Example | Implemented / Planned / Not verified | Exact source or evidence reference | What remains unproven |

Use exact repository paths, API/schema names, test identifiers, commit SHAs and dates where available. If evidence is missing, write **Unknown** or **Not verified**.

## 5. Design, contract or procedure

Describe the normative behavior in a sequence readers can follow.

- **Inputs:** accepted data, identity and preconditions.
- **Outputs:** durable result, response or observable effect.
- **Ownership:** component/domain responsible for the behavior and data.
- **Invariants:** conditions that must always hold.
- **Interfaces:** API, event, schema, CLI or operator boundary.
- **Dependencies:** required services and their failure semantics.

For architecture documents, include a context/container/component diagram only when it clarifies ownership or trust boundaries. For runbooks, use numbered actions and provide exact commands only after validating them against the target environment.

## 6. Security, privacy and safety

Cover applicable controls explicitly:

- Authentication, authorization and least privilege.
- Tenant, pharmacy and patient scope.
- Sensitive-data classification, retention and redaction.
- Input validation, secrets handling and audit trail.
- AI/tool permissions, provenance and human oversight, where applicable.
- Regulatory or clinical claims: state the jurisdiction, accountable reviewer and evidence; otherwise do not claim compliance.

## 7. Failure modes and recovery

| Failure / trigger | Expected behavior | Detection | Recovery / rollback | Data-loss or safety risk |
|---|---|---|---|---|
| Example | Fail closed / retry / degrade | Signal or log | Approved action | Explicit assessment |

Do not recommend destructive actions without preconditions, authorization and a recovery boundary.

## 8. Verification and acceptance

List testable acceptance criteria. Each criterion should have an observable pass/fail outcome.

| ID | Acceptance criterion | Verification method | Evidence / result |
|---|---|---|---|
| AC-01 | Given … when … then … | Test, query, review or drill | SHA, run URL or Not run |

Distinguish unit, integration, end-to-end, operational and Production evidence. Record **Passed**, **Failed**, **Skipped** or **Not run**; never imply a skipped check passed.

## 9. Rollout and operational ownership

- **Environment:** Demo / lab / Production / other.
- **Preconditions and approvals:** who authorizes the action and what must be true.
- **Rollout:** ordered, reversible steps.
- **Observability:** health, logs, metrics, traces and alert owner.
- **Rollback / recovery:** trigger, owner, procedure and known limits.
- **Post-change validation:** expected version and business-level checks.

For non-operational documents, state **Not applicable** with a short reason.

## 10. Open questions and risks

| Item | Impact | Owner | Next action / due date |
|---|---|---|---|
| Unknown or unresolved issue | Consequence | Role | Concrete follow-up |

## 11. References

Link to canonical source documents, ADRs, code, tests, upstream specifications and operational procedures. Prefer repository-relative links for repository files.

## 12. Change history

| Date | Change | Author / owner |
|---|---|---|
| YYYY-MM-DD | Initial version | Role |

---

## Authoring rules

1. One document owns one primary subject. Split unrelated architecture, implementation and operations topics.
2. Put the answer first; use descriptive headings, short paragraphs, lists and tables for comparison—not decoration.
3. Define acronyms on first use and use one term consistently for each domain concept.
4. Mark statements as current behavior, accepted decision, proposal, target or historical evidence.
5. Link to canonical sources instead of copying their content. A summary may explain why a link matters.
6. Date volatile claims and attach them to an exact revision/environment. Never present old evidence as current.
7. Keep EN/RU versions semantically equivalent; update both in the same change.
8. Remove unused sections, examples and placeholders before review. Never leave fabricated evidence or generic “TBD” text in a published standard.
9. Keep examples synthetic and commands safe for the stated environment.
10. Update the relevant index and inbound references when adding, moving or retiring a document.
