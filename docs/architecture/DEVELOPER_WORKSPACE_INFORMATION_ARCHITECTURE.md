# Developer Workspace Information Architecture

**Status:** Approved UI structure; backend capabilities remain independently implemented and must retain their own readiness status.

## Decision

Expose one **Developer Workspace** entry under:

`Administration → Settings → Admin for developers → Developer Workspace`

Do not expose Developer Overview, QA, QA Copilot, Agentic Testing, QA Intelligence, Test Runs & Evidence, and System & Agent Logs as separate nested sidebar entries.

The workspace is one authenticated application surface with internal horizontal navigation. The URL may change between workspace areas to preserve deep links, browser history, access checks, and refresh behavior; these are not separate applications.

## Workspace navigation

| Workspace area | Route | Responsibility |
|---|---|---|
| Overview | `/developer` | Platform status, capability readiness, recent activity and links |
| QA Copilot | `/developer/qa-copilot` | Requirement analysis, risk assessment and scenario assistance |
| Agentic Testing | `/developer/agentic-testing` | Scenario contracts, planning and controlled browser execution |
| QA Intelligence | `/developer/qa-intelligence` | Failure analysis, quality signals and evaluation |
| Test Runs & Evidence | `/developer/test-runs` | Run history, attempts, step results and artifacts |
| System & Agent Logs | `/developer/agent-logs` | Workflow events, agent diagnostics, traces and operational logs |

The navigation is rendered by a shared Developer Workspace route layout. Individual areas remain child routes so direct links, browser back/forward, and route-level loading remain available.

## Overview page

The Overview is the landing page and must distinguish verified runtime data from planned capability status.

Recommended sections:
- QA platform health and dependency availability, sourced from real health endpoints.
- Run summary: passed, failed, blocked and inconclusive counts, only when backed by persisted run data.
- Recent test runs and latest evidence, only when backed by the Run API.
- Agent and workflow activity, sourced from real telemetry/events.
- Capability readiness labels that clearly distinguish Implemented, In progress, CI only and Planned.
- Shortcuts to the five workspace areas.

Never fabricate operational metrics or display placeholder values as live production data. If an API is not implemented, show a clearly labeled unavailable/not connected state.

## Architectural boundaries

A unified frontend is not a monolithic backend. Preserve separate contracts and ownership for:
- QA Copilot and its LLM/RAG context.
- Agentic Testing planning and execution orchestration.
- QA Intelligence and evaluation pipelines.
- Run/attempt/step persistence and evidence registry.
- System telemetry, structured logs and distributed traces.

Project-level authorization, environment permissions and artifact access must be enforced server-side for every API operation. Sidebar visibility is not an authorization control.

## UX rules

- Keep one Developer Workspace sidebar entry.
- Use consistent internal navigation across all workspace routes.
- Keep the Overview first and make the current area visually obvious.
- On narrow screens, allow horizontal scrolling without wrapping the navigation into multiple rows.
- Preserve existing route URLs while moving their navigation into the shared workspace shell.
- Do not add another top-level sidebar entry for QA or Observability unless a future product decision demonstrates a distinct user workflow.

## Acceptance criteria

- Sidebar shows exactly one Developer Workspace entry under Settings → Admin for developers.
- No duplicate nested QA/Developer menu hierarchy remains.
- All six workspace routes render within the same shared navigation shell.
- Direct URL navigation and browser history continue to work.
- Sidebar and workspace navigation tests cover the approved hierarchy.
- UI status labels never imply that an unimplemented backend service is operational.
- Backend RBAC and persistence are implemented independently of frontend navigation.
