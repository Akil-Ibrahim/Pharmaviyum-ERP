# VERIDARIUM Backend Audit — 2026-11-29

- **Repository:** Akil-Ibrahim/Pharmaviyum-ERP
- **Audited ref:** main
- **Audited commit:** b431ab2751b29aec9b5dcf94bd7066013ef68674
- **Audit branch:** audit/veridarium-backend-gap-closure-2026-11-29
- **Scope:** backend implementation, agentic planning, browser execution boundary, evidence lifecycle, authorization, persistence, queueing, observability and demo evidence.
- **Disposition:** foundation exists; backend execution service is not production-ready and is not yet an end-to-end runnable VERIDARIUM service.

## 1. Executive result

**VERIDARIUM backend is partially implemented, not complete.** The repository contains a narrow deterministic LangGraph planning foundation and strict Pydantic scenario/result contracts. A separate TypeScript Playwright adapter is exercised by frontend E2E tests. These pieces are useful and tested, but they are not connected by a server-side run API or durable execution service.

The architecture and acceptance documents correctly identify most missing backend services. The product overview contained an over-broad implementation statement that implied backend evidence collection, bounded retries and human review were implemented. This audit corrects that status: CI artifact attachment is not a persistent evidence registry, and documented human-review principles are not a persisted review workflow.

## 2. Verified implementation inventory

| Capability | Repository evidence | Audit status |
|---|---|---|
| Scenario contract | src/pharmaviyum/ai/agentic_testing/schemas.py | Implemented: strict Pydantic model, extra fields forbidden, immutable model, 1–8 steps, three allowlisted actions |
| Origin validation | normalized_origin and validate_scenario_target in the same module | Implemented as string/origin allowlist validation; not DNS/IP or network-egress enforcement |
| LangGraph planning | src/pharmaviyum/ai/agentic_testing/graph.py | Implemented: side-effect-free validation and bounded plan construction only |
| Result contract | src/pharmaviyum/ai/agentic_testing/results.py | Implemented: strict step/run models and deterministic verdict derivation |
| Backend unit tests | tests/unit/ai/test_agentic_testing_graph.py; tests/unit/ai/test_agentic_testing_results.py | Implemented: focused contract/planner tests exist |
| Browser adapter | frontend/shadcn-admin/e2e/support/agentic-plan.ts | Implemented in the frontend E2E harness only; not a backend worker or service |
| Adapter E2E | frontend/shadcn-admin/e2e/agentic-plan.spec.ts | Implemented: local preview scenario and negative validation cases |
| CI evidence | Frontend Playwright report/test-results artifacts | CI-scoped retention only; not application evidence storage or run history |
| Developer Workspace | frontend/shadcn-admin/src/routes/_authenticated/developer/agentic-testing.tsx and related routes | UI route exists; route presence does not prove backend run capability |
| QA RBAC | Product docs note user model has is_superuser; no persisted QA project permission model | Not implemented |
| FastAPI Run API | No VERIDARIUM run router/service found in the audited source tree | Not implemented |
| Durable run persistence | No VERIDARIUM project/scenario/run/attempt/step/evidence/review models or migrations found | Not implemented |
| Dedicated queue/worker | No dedicated VERIDARIUM outbox, queue consumer or browser worker found | Not implemented |
| Evidence registry | No persistent VERIDARIUM metadata/object-storage lifecycle found | Not implemented |
| Human review | No append-only persisted VERIDARIUM review workflow found | Not implemented |
| VERIDARIUM telemetry | No complete run lifecycle trace/metric/log instrumentation found | Not implemented as a service-level capability |

## 3. Important implementation boundaries and risks

### 3.1 Planning is not execution

The LangGraph graph validates the supplied scenario and returns a plan. It does not launch Playwright, call an LLM, persist a run, dispatch work or observe a browser. A planned result must never be presented as a successful test run.

### 3.2 Frontend adapter is not a secure isolated runner

The TypeScript adapter is a useful bounded E2E harness. It restricts the action vocabulary, limits plans to eight steps and blocks cross-origin main-frame navigation. However:

- its route handler checks main-frame navigation requests; it is not a general outbound-network policy for all browser requests;
- it does not perform DNS resolution/IP-range validation or enforce a container-level egress allowlist;
- it is invoked by the frontend Playwright test suite, not by a backend queue worker;
- it returns in-memory results and attaches JSON/screenshots to CI; it does not persist run/attempt/evidence records.

Therefore it is not yet safe to expose as a general remote execution service.

### 3.3 Result-contract hardening still needed

The result contract correctly prevents a caller from overriding a derived verdict and rejects naive timestamps. Before it becomes a persisted API/worker boundary, add explicit validation for:
- contiguous, unique, ordered step indexes;
- consistency between the approved scenario plan and returned step count/actions;
- required evidence completeness for PASS;
- stable evidence reference formats and artifact ownership;
- terminal lifecycle transitions, cancellation and attempt-level retry history.

### 3.4 Authorization boundary is incomplete

The Developer navigation is visible to authenticated users, and the current user/role model does not provide project-scoped QA permissions. UI visibility is not authorization. Before project/run/log/evidence data is exposed, every API operation and worker claim must enforce project membership and action permissions from trusted server-side records.

### 3.5 Documentation reconciliation

The Run API architecture and execution acceptance matrix already label the service as proposed/not implemented. The product overview's previous implementation paragraph overstated evidence collection, retries and human review. It must be aligned to the actual source inventory in this audit.

## 4. Demo evidence and its limits

PR #455 (feat: advance VERIDARIUM workspace and pharmacy deployment readiness) is merged. The merge commit is a9c8dd020f141643337496057f3637cf5466f7d7.

The post-merge Demo workflow run **46204239684** completed successfully. Its job passed build, exact-commit CI waits, read-only schema compatibility, deployment activation and read-only smoke checks for health/version/readiness, SPA entrypoints, invalid-credential handling (HTTP 401) and unauthenticated POS protection (HTTP 401).

This verifies the Pharmaviyum Demo deployment path and those smoke checks. It does **not** verify a valid successful sign-in, a VERIDARIUM backend run API, durable browser execution, queue recovery, evidence persistence, QA RBAC or a production-ready VERIDARIUM service.

## 5. Backend delivery sequence

Do not implement the whole service as one large change. Deliver and prove each gate independently:

1. **Gate 0 — contracts and threat model:** freeze project/environment/actor contracts, scenario versioning, lifecycle, permission names, data classification and SSRF/egress threat model.
2. **Gate 1 — persistence + read-only API:** project, membership, scenario versions, environments, runs, attempts, steps, evidence metadata and review event models; migrations; project-scoped authenticated reads.
3. **Gate 2 — create + durable dispatch:** transactional outbox, dedicated QA queue, idempotency, bounded retry, worker leases, cancellation and recovery.
4. **Gate 3 — isolated Playwright runner:** disposable non-root runtime, fresh context, synthetic fixtures, strict network egress controls, DNS/IP and redirect checks, resource limits, no application DB credentials.
5. **Gate 4 — deterministic results + evidence:** runner-output validation, immutable attempts, private object storage, SHA-256, MIME/size checks, redaction and retention.
6. **Gate 5 — human review + UI integration:** append-only review events; frontend consumes real API state and evidence; server-side permissions on every operation.
7. **Gate 6 — observability + operational drills:** bounded OpenTelemetry spans/metrics, redacted structured logs, queue/run dashboards, backup/restore, cancellation and worker-crash drills.

## 6. Non-negotiable acceptance rules

- Demo/staging only; never Production execution in the initial implementation.
- Synthetic data only; no patient, prescription, sale, inventory or live pharmacy writes.
- No arbitrary shell, JavaScript, Python, unrestricted selectors or user-supplied target URLs.
- No PASS without all required deterministic assertions and required evidence.
- AI output cannot override runner observations or deterministic verdicts.
- Every run is scoped to an authorized project and environment.
- Retries create new immutable attempts; they never overwrite the first failure.
- Broker/worker outages cannot silently drop accepted work or convert it to PASS.
- Every artifact is private, hashed, bounded, redacted and authorization-checked.
- No main merge or Demo/Production mutation until relevant CI, adversarial tests and the exact deployed Demo smoke gates pass.

## 7. Files reviewed

- src/pharmaviyum/ai/agentic_testing/schemas.py
- src/pharmaviyum/ai/agentic_testing/graph.py
- src/pharmaviyum/ai/agentic_testing/results.py
- tests/unit/ai/test_agentic_testing_graph.py
- tests/unit/ai/test_agentic_testing_results.py
- frontend/shadcn-admin/e2e/support/agentic-plan.ts
- frontend/shadcn-admin/e2e/agentic-plan.spec.ts
- frontend/shadcn-admin/src/routes/_authenticated/developer/agentic-testing.tsx
- docs/quality/VERIDARIUM.md
- docs/quality/VERIDARIUM_RUN_API_ARCHITECTURE.md
- docs/quality/VERIDARIUM_EXECUTION_ACCEPTANCE_MATRIX.md
- docs/ai/agentic-testing-demo.md
