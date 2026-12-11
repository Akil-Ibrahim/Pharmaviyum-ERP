# Pharmaviyum Design System — Foundation and Adoption Plan

**Status:** Proposed implementation baseline  
**Date:** 2026-12-11  
**Baseline commit audited:** `8ae0b23b0a948baca9fe68028d47965325d23684` (post-security-remediation `main`)  
**Scope:** `frontend/shadcn-admin/`  
**Owner:** Pharmaviyum engineering

## 1. Purpose

Establish one governed, accessible, pharmacy-workflow-oriented design system for the Pharmaviyum ERP frontend. The system must improve consistency and implementation speed without introducing a second UI framework, replacing working application architecture, or changing pharmacy business behavior.

This document is an adoption plan, not evidence that every listed domain component or accessibility criterion is already implemented.

## 2. Audited source of truth

The repository's root `AGENTS.md` identifies `frontend/shadcn-admin/` as the application frontend. The sibling `frontend/src/` directory is a small separate tree and is not the configured application target in the project instructions.

The audited frontend already contains:

- React 19, TypeScript 6 and Vite 8.
- TanStack Router and TanStack Query.
- TanStack Table for advanced tabular interactions.
- Tailwind CSS v4.
- shadcn/ui configured as `new-york`, `rsc: false`, CSS-variable theming, Lucide icons and Radix UI primitives.
- React Hook Form and Zod.
- Recharts, Sonner, CVA, clsx and tailwind-merge.
- Bun with a committed `bun.lock`.
- Vitest Browser and Playwright.

The existing shadcn configuration is `frontend/shadcn-admin/components.json`. The semantic theme source is `src/styles/theme.css`; the Tailwind entry and global styles are `src/styles/index.css`.

The local `src/components/ui/` directory already contains 30 shadcn-style primitives:

- alert-dialog, alert, avatar, badge, button, calendar, card;
- checkbox, collapsible, command, dialog, dropdown-menu, form;
- input-otp, input, label, popover, radio-group, scroll-area;
- select, separator, sheet, sidebar, skeleton, sonner;
- switch, table, tabs, textarea and tooltip.

The application also has shared layout, navigation, data-table, command-menu, date-picker, page-header and error-state components, plus feature areas for dashboard, POS, pharmacist workspace, products/catalogue, settings, users and other workflows.

**Conclusion:** shadcn/ui is already part of the application. The immediate task is to govern, audit and compose the existing implementation—not to install a second copy or scaffold another admin application.

## 3. Technology decision

### Retain the current Radix-based shadcn implementation

Keep the current `new-york` style, Radix primitives, Lucide icons, Tailwind v4, CSS-variable tokens and existing component paths.

Do not migrate the existing application to Base UI or React Aria as part of this initiative. The official shadcn/ui project made Base UI the default for new projects in July 2026, while explicitly continuing to support Radix and advising existing working applications that migration is not required. A primitive-library migration is a separate, explicitly reviewed architecture decision—not an incidental result of adding components.

References:
- https://ui.shadcn.com/docs/changelog/2026-07-base-ui-default
- https://ui.shadcn.com/docs/installation
- https://ui.shadcn.com/docs/components

### No dependency expansion in the foundation phase

The audited package manifest already includes the principal capabilities needed for the initial design-system work: TanStack Table, Recharts, React Hook Form, Zod, Sonner, Lucide, CVA, clsx and tailwind-merge.

Do not add another table, chart, form, icon, toast, state-management or component framework without a documented gap and dependency review. Do not update dependency versions or lockfiles merely to adopt upstream examples.

## 4. Layered component architecture

Use four explicit layers:

1. **Primitives —** local shadcn components in `src/components/ui/`. They provide accessible interaction behavior and theme-aware visual building blocks. Keep them generic and free of pharmacy business rules.
2. **Shared application components —** composition patterns such as page headers, data-table controls, navigation, empty/loading/error states and reusable form layouts. Promote a component here only after a real cross-feature reuse case exists.
3. **Domain components —** pharmacy-specific presentation and interaction components owned by their feature or domain. They consume typed API/domain contracts and must not become a second source of business truth.
4. **Feature routes —** dashboard, POS, catalogue, inventory, procurement, suppliers, users and settings. Routes orchestrate feature workflows and data; they do not redefine primitive behavior.

Dependency direction is one-way: feature routes may compose domain and shared components; domain components may use shared components and primitives; primitives must never import feature code or backend business modules.

## 5. Current implementation usage snapshot

This source-level snapshot was checked against the design-system feature branch and reconciled with the post-security-remediation `main` baseline. It is intentionally narrower than a full frontend audit and does not claim runtime verification.

### Existing composition patterns

| Area | Source evidence | Current conclusion |
|---|---|---|
| Dashboard | `src/routes/_authenticated/index.tsx`, `src/features/dashboard/index.tsx`, `src/features/dashboard/api.ts` | The authenticated index renders the Dashboard feature. The feature consumes typed dashboard context/summary API responses and composes Card, Badge, Button, Select and Recharts. Do not scaffold a replacement dashboard as part of primitive adoption. |
| POS | `src/routes/_authenticated/pos.tsx`, `src/features/pos/workspace.tsx` | The route renders `PosWorkspace`. The workspace uses React Query for pharmacy, medicine search and lot retrieval, local cart state, and a checkout mutation. It composes existing Badge, Button, Card and Input primitives. Do not replace or reimplement the POS workflow as a design-system exercise. |
| Data tables | `src/components/data-table/` and `src/features/tasks/components/tasks-table.tsx`, `src/features/users/components/users-table.tsx` | Shared TanStack Table toolbar, pagination and column-header patterns are already consumed by more than one feature. Prefer these over feature-local reimplementations where behavior matches. |
| Navigation | `src/components/layout/app-sidebar.tsx`, `src/components/layout/nav-group.tsx`, `src/components/layout/data/sidebar-data.ts` | The application sidebar is already composed from the local Sidebar primitive and shared navigation components. Preserve the current information architecture unless a separate product decision changes it. |
| Theme | `src/styles/theme.css`, `src/styles/index.css` | Light/dark semantic tokens, chart/sidebar tokens and selectable accent themes already exist. New components must consume these tokens rather than adding independent palettes. |

### Verified component reuse and duplication candidates

- `DataTableToolbar`, `DataTablePagination` and `DataTableColumnHeader` are reused by the Tasks and Users tables.
- The shared data-table barrel exports the generic selection/keyboard-accessible `DataTableBulkActions` shell. Tasks and Users each compose that shell from a feature-local `data-table-bulk-actions.tsx` that owns its distinct action set and confirmation dialog. This is a sound separation of shared interaction mechanics from feature-specific commands, not duplicate implementation; preserve it unless a concrete API gap is demonstrated.
- The POS feature tree contains both `index.tsx` and `workspace.tsx`. The authenticated POS route imports `PosWorkspace` from `workspace.tsx`. A repository code search did not identify a route importing the separate `Pos` export from `index.tsx`; confirm with a full local reference search before removing or merging either implementation.
- The generic `src/components/ui/table.tsx` already wraps tables in a responsive horizontal-overflow container and exports `TableCaption`. Prefer using the existing caption rather than creating another table primitive.

### Test coverage observed in source

- Playwright specs exist for authentication, Dashboard and POS (`e2e/auth.spec.ts`, `e2e/dashboard.spec.ts`, `e2e/pos.spec.ts`).
- Dashboard E2E covers unauthenticated redirect and a dashboard render using intercepted API responses.
- POS E2E covers medicine search/add-to-cart, an underpayment guard, cash checkout and receipt confirmation using intercepted API responses.
- These are useful browser-level tests, but mocked API tests do not establish backend transaction correctness, live integration behavior, tenant isolation or complete failure-path coverage. Do not describe them as proof of production readiness.

### Domain and consistency review items

1. POS currently derives a pre-checkout subtotal and change preview in the browser from catalogue price and cart quantity. Keep this explicitly a preview; the backend response remains authoritative for completed sale totals, allocations and receipt state. Review stale-price/stock and server-rejection paths before expanding POS abstractions.
2. The shared DataTable toolbar uses TanStack Table's client-side filter state. Do not apply it unchanged to large pharmacy catalogues where the API contract requires server-side filtering, sorting or pagination.
3. The 2026-11-25 route-readiness audit predates the currently inspected Dashboard and POS implementations. Its Dashboard/POS `return null` findings are stale for this branch snapshot. Re-audit its other route findings against the current branch before using that report as a release gate.
4. The design-system audit does not establish WCAG 2.2 AA conformance, keyboard/screen-reader behavior, real API behavior or production domain correctness. Those require dedicated tests and runtime review.

## 6. Component adoption priorities

Adopt and improve existing components in this order. This is a priority map, not a claim that every capability is complete.

| Priority | Component group | Intended use |
|---|---|---|
| P0 | Sidebar, navigation, breadcrumb, page header | Stable ERP navigation and consistent page framing |
| P0 | Table, TanStack Table data-table patterns, pagination, filters, column visibility | Drug catalogue, stock, batches, sales, suppliers and audit records |
| P0 | Form, input, select, calendar, popover, label, checkbox, radio, validation | Receiving, procurement, catalogue maintenance and settings |
| P0 | Dialog, alert-dialog, sheet, dropdown-menu, command | Confirmed actions, contextual operations and keyboard-driven navigation |
| P0 | Card, badge, skeleton, alert, sonner, tooltip | Metrics and explicit loading, status, success and failure feedback |
| P1 | Tabs, collapsible, scroll-area, switch, avatar | Dense operational workspaces and settings |
| P1 | Recharts wrappers and chart containers | Analytics only when data provenance and units are defined |

Do not create duplicate components where an existing primitive or shared component already meets the requirement. Use wrappers to add a Pharmaviyum-specific API only when they encode a stable cross-feature convention.

## 7. Pharmacy domain components — gated proposals

The following domain components are candidates for later feature work. They are not to be added as decorative mockups or populated with fabricated values.

| Candidate | Required source of truth / acceptance boundary |
|---|---|
| DrugIdentity | Typed catalogue contract; keep generic/brand, ingredient, strength, form and pack presentation distinct |
| StockStatus | Server-provided stock semantics, location and freshness; never infer availability |
| BatchExpiryCell | Batch/lot and expiry from authoritative API response; no client-created batch facts |
| FEFOAllocationSummary | Backend allocation result; frontend must not implement competing FEFO rules |
| MoneyDisplay | API-provided amount and currency; no hardcoded currency or client-recomputed totals |
| POSCartLine / POSConfirmation | Server-calculated pricing, discount, tax and transaction outcome; no success before server confirmation |
| InventoryMovementRow | Authoritative movement and audit identifiers; immutable event history |
| SupplierReference | Typed supplier contract and permission-aware actions |
| AuditTimeline | Sanitized audit events; never expose patient or tenant secrets |

Domain components require the adjacent API contract, authorization rules, feature code and tests to be inspected before implementation. POS, dispensing, patient, inventory, batch/expiry and FEFO work is high risk and requires negative/boundary tests plus relevant integration/E2E and domain review.

## 8. Design-token governance

Use the existing semantic CSS variables as the only shared color source:

- surfaces: `background`, `card`, `popover`;
- text: `foreground`, `muted-foreground`;
- controls: `primary`, `secondary`, `accent`, `destructive`;
- structure: `border`, `input`, `ring`;
- data visualization: `chart-1` through `chart-5`;
- navigation: `sidebar-*`;
- geometry: `--radius` and derived radius tokens.

Rules:

- Preserve light and dark themes.
- Use semantic tokens in components; do not add arbitrary one-off colors when a semantic token or status treatment exists.
- Status must not be communicated by color alone; pair it with text, iconography or another non-color cue.
- Keep typography, spacing, density, focus, border and elevation patterns consistent.
- Do not introduce per-page theme systems or uncontrolled CSS overrides.
- Do not change the established brand identity or dashboard visual language as a side effect of primitive upgrades.

## 9. Accessibility and responsive acceptance

Target WCAG 2.2 AA. For each changed interactive component, verify:

- semantic HTML and accessible name/description;
- keyboard operation, logical tab order and visible focus;
- focus entry, containment and restoration for dialogs/sheets;
- screen-reader announcement of meaningful async status and errors;
- text and non-text contrast in light and dark themes;
- zoom/reflow and narrow viewport behavior;
- touch target usability where the workflow is used on mobile.

Automated accessibility checks are necessary but not sufficient. Record known exceptions and validate critical workflows manually.

## 10. Implementation sequence

### Phase 0 — Baseline and inventory

- Confirm the active frontend entry points, current component inventory and usage.
- Map existing primitives to actual routes and features.
- Identify duplicate, unused, missing and inconsistent components.
- Record the initial build, lint, format and test baseline in a real checkout.
- Do not change application dependencies or primitive library.

### Phase 1 — Foundation consistency

- Define and document component naming, variants, composition and token usage.
- Align shared page framing, navigation, feedback and empty/loading/error patterns.
- Add or improve component tests for changed behavior.
- Verify light/dark and responsive states.

### Phase 2 — Data-heavy ERP patterns

- Standardize table toolbar, filtering, sorting, pagination and column visibility on TanStack Table.
- Keep server-side pagination/filtering for large catalogues and inventory datasets where the API supports it.
- Define typed, reusable formatting for dates, quantities and money without assuming a locale or currency.
- Verify empty, loading, error, stale-data and permission-denied states.

### Phase 3 — Pharmacy domain composition

- Introduce domain components only alongside real feature/API work.
- Preserve server authority for medication identity, inventory, batches, expiry, FEFO, dispensing and POS totals.
- Add workflow-level tests and human domain review for critical operations.

### Phase 4 — Governance and measurement

- Track component adoption and duplication.
- Run visual regression and accessibility checks on critical routes.
- Establish performance budgets only after reproducible baselines.
- Review upstream shadcn changes selectively; pin and test updates through normal dependency governance.

## 11. Pull-request acceptance checklist

A design-system PR is ready for review only when applicable items are evidenced:

- [ ] Change is made on a feature branch; no direct commit to `main`.
- [ ] Existing local primitive and feature patterns were inspected first.
- [ ] No competing UI framework, package manager or token system was introduced.
- [ ] No unnecessary dependency or lockfile changes.
- [ ] No backend contract, authorization, patient, tenant, POS or inventory behavior was changed incidentally.
- [ ] Semantic tokens, light/dark theme and responsive behavior are preserved.
- [ ] Keyboard, focus and accessible naming were checked for changed interactions.
- [ ] Focused tests and applicable lint/format/build checks were actually run.
- [ ] Critical workflow E2E and domain review were added when risk requires them.
- [ ] No synthetic/demo metrics are presented as production facts.
- [ ] Changed files, exact commit SHA, checks and unresolved risks are reported.
- [ ] No automatic merge or deployment.

## 12. Explicit non-goals

This initiative does not:

- migrate Radix to Base UI or React Aria;
- replace React, Vite, TanStack Router/Query/Table, Tailwind or Bun;
- copy an upstream admin template wholesale;
- add a second frontend application or duplicate UI dependency tree;
- redesign or replace the Dashboard or POS business workflows;
- fabricate pharmacy data or replace backend validation;
- change authentication, tenant isolation, database schema, production configuration or deployment.

## 13. References

- Project rules: `AGENTS.md` and `frontend/shadcn-admin/AGENTS.md`.
- Frontend standards: `docs/development/FRONTEND_ENGINEERING_STANDARDS.md`.
- Frontend maturity model: `docs/development/FRONTEND_ENGINEERING_MATURITY_MODEL.md`.
- Project skill integration: `docs/development/FRONTEND_PROJECT_SKILL_INTEGRATION.md`.
- shadcn/ui source and documentation: https://github.com/shadcn-ui/ui and https://ui.shadcn.com/docs.

## 14. External block-library adoption: shadcn-ui-blocks

Reviewed source: `https://github.com/shadcnblocks/shadcn-ui-blocks` (default branch `master`, repository snapshot checked 2026-12-11). The upstream README describes 55 free marketing blocks built with shadcn/ui, Tailwind CSS 4 and React. This is a pattern/source collection, not a pharmacy ERP domain library.

### Compatibility and licensing gate

- The source project uses shadcn-style primitives and Tailwind CSS 4, which makes selective source adaptation technically plausible. Its `components.json` is configured for Next.js/RSC (`rsc: true`) and a different alias map; Pharmaviyum is a Vite SPA (`rsc: false`). Never copy its project configuration, package manifest or Next.js assumptions into the active app.
- The repository metadata reports `license: other`; its `LICENSE.md` is titled `MIT + Commons Clause License Condition v1.0`. The text permits commercial use but prohibits selling, sublicensing or redistributing the components themselves, whether standalone, bundled or ported. Treat this as a per-component legal review gate; preserve required copyright/license notices and obtain legal review if the intended distribution model is unclear.
- Do not import the repository wholesale, add it as a runtime dependency, or bulk-copy its blocks. Copy only an individually reviewed source block when its structure materially improves an identified Pharmaviyum workflow. Check its assets, fonts, icons, animation dependencies and any third-party licenses separately.
- The upstream package manifest contains a broad dependency set (including Next.js, Three.js, Framer Motion and several carousel/globe libraries). None of that is justification to add dependencies to Pharmaviyum. Reuse the existing React, Tailwind, Radix, Lucide, Recharts and motion capabilities where compatible; add a dependency only for a concrete, tested requirement.

### Suitable and unsuitable adoption targets

Potentially useful as visual/layout references after adaptation: page headers, responsive content grids, empty states, filters/toolbars, metric-card compositions and structured settings layouts.

Do not adopt marketing hero sections, pricing tables, testimonials, logo clouds, animated promotional sections or decorative 3D/globe blocks into core ERP workflows. They do not solve pharmacy operations and can add visual noise, bundle cost and accessibility risk.

### Required review before importing any block

1. Identify the exact Pharmaviyum route and user task the block improves; reject generic visual additions without a workflow benefit.
2. Verify the license and provenance of the exact source file and any embedded assets.
3. Replace hard-coded copy, sample metrics, mock records and placeholder actions with typed feature data and real, permission-checked handlers. Never ship demo values as pharmacy operational data.
4. Map all colors, typography, radii, spacing and focus states to Pharmaviyum semantic tokens; preserve the current Radix primitives and `new-york` component conventions.
5. Check responsive behavior, keyboard navigation, screen-reader labels, reduced motion and loading/empty/error states.
6. Add component tests and route-level browser coverage appropriate to the interaction; run lint, format, TypeScript, production build and E2E checks.
7. Record the upstream source URL, source revision, license and local adaptations in the relevant file header or third-party notices.

Decision: use shadcn-ui-blocks selectively as a visual implementation reference. Do not install or bulk-integrate the collection. No upstream block has been copied into the product in this documentation phase.

