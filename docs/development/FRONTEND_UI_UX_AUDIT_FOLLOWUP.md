# Frontend UI/UX Audit Follow-up

**Audit date:** 2026-12-15  
**Branch baseline:** `main` (source inspected during this follow-up)  
**Method:** Read-only GitHub source inspection and review of the user-provided Developer Workspace screenshot.  
**Scope:** Authenticated application shell, navigation, Dashboard, POS entry point, accessibility landmarks, and frontend data freshness.  
**Status:** Source-level findings only. No browser session, local build, test execution, axe scan, screen-reader test, or device-level visual verification was performed.

This follow-up supplements the earlier [Frontend Implementation Audit](./FRONTEND_IMPLEMENTATION_AUDIT.md) and [Frontend Route Readiness Audit](./FRONTEND_ROUTE_READINESS_AUDIT.md). Findings below are based on the current source paths inspected on this date. Earlier statements that Dashboard and POS render `null` are stale for the current source: the authenticated index now renders the Dashboard feature, and `/pos` renders `PosWorkspace`.

## 1. Current verified implementation

| Surface | Current source evidence | Source-level status |
|---|---|---|
| Application shell | `components/layout/authenticated-layout.tsx`, `header.tsx`, `app-sidebar.tsx` | Implemented foundation |
| Navigation | `components/layout/data/sidebar-data.ts`, `nav-group.tsx` | Implemented; direct Developer Workspace navigation is handled separately in PR #541 |
| Dashboard | `routes/_authenticated/index.tsx` → `features/dashboard/index.tsx` → `features/dashboard/api.ts` | API-backed implementation present |
| POS | `routes/_authenticated/pos.tsx` → `features/pos/workspace.tsx` | Cash POS workspace present |
| Theme | `styles/index.css`, `styles/theme.css`, `components.json` | Semantic theme tokens and light/dark theme foundations present |
| Skip navigation | `components/skip-to-main.tsx`, `components/layout/main.tsx` | Potentially broken target; see F-01 |

## 2. Prioritized findings

### F-01 — Skip-to-main link target is not established

**Priority:** P1 · **Area:** Accessibility / application shell

The shared `SkipToMain` component links to `#content`. The inspected shared `Main` component does not declare `id="content"`, and repository code search did not find another matching target.

**Impact:** Keyboard users may activate the skip link without being moved to the main content. The link is useful only when its target exists and receives a sensible focus/navigation result.

**Required change:** Establish one stable, unique main-content target in the authenticated layout. Verify that the target is present on every authenticated route, that the link is visible on keyboard focus, and that focus/navigation lands at the intended content. Check for nested `main` landmarks while doing so.

**Verification:** Keyboard-only test on Dashboard, POS, Developer Workspace, and a settings route; inspect the accessibility tree and verify exactly one primary main landmark per page.

### F-02 — POS checkout does not invalidate the active Dashboard query

**Priority:** P1 · **Area:** Server-state consistency

The active Dashboard query key is `['pharmacy-dashboard-summary', selectedPharmacyId, periodDays]` in `features/dashboard/index.tsx`. The active POS workspace's checkout success handler invalidates `['dashboard']` in `features/pos/workspace.tsx`.

**Impact:** The invalidation key does not match the Dashboard summary key. A successful sale may therefore leave Dashboard figures stale until the normal refetch/staleness cycle runs.

**Required change:** Centralize or consistently share query-key factories for Dashboard and POS-related data. After successful checkout, invalidate the exact pharmacy dashboard summary key(s) affected by the sale. Do not invalidate unrelated caches broadly.

**Verification:** Add a deterministic integration/component test: complete a sale, assert the relevant Dashboard summary query is invalidated/refetched, and confirm the displayed sales/revenue values update from the returned server response.

### F-03 — Two POS feature implementations exist

**Priority:** P1 · **Area:** Feature architecture / maintainability

The active route `routes/_authenticated/pos.tsx` imports `PosWorkspace` from `features/pos/workspace.tsx`. A separate `Pos` implementation remains in `features/pos/index.tsx`. The two files contain overlapping product search, cart, lot lookup and checkout responsibilities, but their UI and state handling differ.

**Impact:** Future fixes can be applied to the inactive implementation by mistake. Divergent behavior and duplicated domain-facing UI logic increase maintenance and regression risk.

**Required change:** Run a complete repository reference search and inspect tests/imports before deciding ownership. Keep one canonical route-level POS implementation. Remove the unused duplicate only after proving it has no consumers, or document a clear boundary if both are intentionally retained. Do not merge business rules into the frontend; backend contracts remain authoritative.

**Verification:** Route/import reference test, POS component tests, and cashier E2E coverage against the canonical implementation.

### F-04 — Header notifications are a static placeholder

**Priority:** P2 · **Area:** UX honesty / operational usability

The header's Notifications popover currently displays a fixed “caught up / no notifications” state. No notification query or event subscription is used in the inspected header component.

**Impact:** The bell presents itself as a live operational feature even though the inspected implementation is static. Users may reasonably expect actionable stock, expiry, order, or system notifications.

**Required change:** Either connect it to a documented notification contract with loading, unread, empty, error and mark-as-read states, or clearly represent it as unavailable and avoid implying that it is monitoring live events. Do not invent notification content.

**Verification:** Test unread/empty/error states, keyboard interaction, focus return, and screen-reader announcements.

### F-05 — Dashboard supports pharmacy selection despite the agreed single-pharmacy product scope

**Priority:** P2 · **Area:** Product information architecture

The Dashboard fetches pharmacy context and renders a pharmacy selector when multiple pharmacies are returned. The current product direction for the initial ERP dashboard is a single-pharmacy operational workspace.

**Impact:** A multi-pharmacy selector adds a control and state branch that may not belong in the agreed first-release experience. This is a product-scope alignment issue, not evidence that the backend must stop supporting multiple pharmacies.

**Required change:** Confirm whether the single-pharmacy assumption remains the release scope. If yes, show the authorized pharmacy context without a branch-switching control, while preserving backend authorization and tenant scoping. Do not hard-code a pharmacy identifier or weaken server-side access checks.

**Verification:** Test the zero-pharmacy, one-pharmacy and unexpected multiple-pharmacy context states. The multiple-pharmacy state must fail safely or follow an explicitly approved product rule.

### F-06 — Responsive CSS exists, but responsive behavior is not yet verified

**Priority:** P1 · **Area:** Responsive UX

The Dashboard has breakpoints for its lower grid and metric rings, and the POS workspace uses responsive grid and wrapping utilities. This is source evidence of responsive intent, not proof of a usable layout at phone/tablet widths.

**Impact:** The supplied screenshot shows the desktop-style Developer Workspace inside a narrow mobile browser viewport. A screenshot alone cannot establish whether the app's mobile navigation, content width, card density, tables, focus order and dialogs work correctly.

**Required change:** Validate at representative widths (360, 390, 768, 1024, 1280 and 1440 CSS px), including zoom/reflow and landscape. Use a mobile drawer/collapsed navigation pattern when appropriate; preserve task-critical POS controls and avoid hidden horizontal overflow.

**Verification:** Browser screenshots and interaction tests at the listed widths; check keyboard navigation and touch target sizing.

## 3. Recommended remediation sequence

| Order | Work | Exit criteria |
|---:|---|---|
| 1 | Fix and test the skip-to-main target and main landmark structure | Working skip link and one primary main landmark per authenticated route |
| 2 | Align POS checkout and Dashboard query invalidation | Deterministic cache invalidation/refetch test passes |
| 3 | Establish one canonical POS implementation | No unexplained duplicate implementation or imports |
| 4 | Resolve notification placeholder product behavior | Honest, contract-backed notification experience or explicit unavailable state |
| 5 | Align Dashboard pharmacy selection with approved single-pharmacy scope | Product decision documented and all context states tested |
| 6 | Run responsive and accessibility verification | Captured device-width evidence, keyboard checks and automated scan results recorded |

## 4. Evidence limits

- This is not a screenshot-capture audit of every route and interaction.
- The supplied screenshot is evidence only of the visible Developer Workspace state in that image.
- Source inspection cannot prove runtime behavior, backend authorization, API correctness, keyboard focus, screen-reader output, contrast compliance, performance, or production readiness.
- No tests, build, deployment, or browser validation were executed during this follow-up.
- The findings must be rechecked against the exact PR head before implementation or merge.

## 5. Related engineering references

- [Frontend Engineering Standards](./FRONTEND_ENGINEERING_STANDARDS.md)
- [Frontend Engineering Maturity Model](./FRONTEND_ENGINEERING_MATURITY_MODEL.md)
- [Frontend Route Readiness Audit](./FRONTEND_ROUTE_READINESS_AUDIT.md)
- [Pharmaviyum Design System](../architecture/PHARMAVIYUM_DESIGN_SYSTEM.md)
- [PR #541 — Developer Workspace navigation](https://github.com/Akil-Ibrahim/Pharmaviyum-ERP/pull/541)
