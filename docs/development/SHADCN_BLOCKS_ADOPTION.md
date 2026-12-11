# shadcnblocks Adoption Plan — Pharmaviyum ERP

**Status:** Initial selective-adoption baseline  
**Scope:** `frontend/shadcn-admin/`  
**Upstream reference:** https://github.com/shadcnblocks/shadcn-ui-blocks

## Decision

Use shadcnblocks as a visual and interaction-pattern reference, not as an installed component framework or a second design system. Adapt selected patterns to Pharmaviyum's existing shadcn/ui `new-york` primitives, semantic theme tokens, pharmacy workflows, and API contracts.

No shadcnblocks runtime dependency, registry-wide import, CLI overwrite, or replacement component library is approved by this plan.

## Existing implementation to preserve

The active frontend already provides the main capabilities needed for this adoption:

- React 19, TypeScript, Vite 8, Tailwind CSS 4 and shadcn/ui `new-york`.
- Local Radix-based primitives and CSS-variable light/dark theme tokens.
- TanStack Router and TanStack Query for routes and server state.
- TanStack Table and shared data-table components for sorting, filtering, pagination, column visibility and bulk-action patterns.
- React Hook Form and Zod for validated forms.
- Recharts for analytics and time-series visualization.
- Bun and the committed `bun.lock`.

The installed local components and the project-owned frontend standards remain authoritative. Upstream block code must be inspected and adapted; it must not be copied blindly.

## Selected block families and target mapping

| Priority | Block family | Pharmaviyum target | Adoption rule |
|---|---|---|---|
| Deferred | Dashboard / KPI cards | Future authenticated pharmacy dashboard redesign | Do not modify the dashboard until the product brief is approved. When authorized, use official shadcn/ui primitives as the implementation source and shadcnblocks only as a selectively adapted visual reference. Preserve pharmacy API contracts and evidence-backed metrics. |
| P0 | Data tables | Drug catalog first; inventory, batches, suppliers, procurement and sales after their API contracts are verified | The sellable product catalog now uses the existing TanStack Table and shared toolbar, column visibility, sorting and pagination primitives. Its search remains server-backed; the current API result cap (50 list / 100 search) is explicit. Do not imply this catalog is an inventory/lot/dispensing view. Extend other entities only after their endpoint schemas and server-side pagination/filter contracts are verified. |
| P0 | Application shell | Sidebar, topbar, breadcrumbs, page headers and contextual actions | Improve the current shell incrementally. Do not replace navigation wholesale or add duplicate headers, settings controls, theme systems or icon libraries. |
| P0 | Forms and dialogs | Drug maintenance, receiving, purchasing, stock adjustment and administrative workflows | Use local shadcn primitives with React Hook Form + Zod. Keep mutations explicit, server-validated and recoverable; show success only after server confirmation. |
| P1 | Analytics | Sales, revenue, stock and expiry analysis | Use the installed Recharts package and backend-returned aggregates. Define units, periods and comparison baselines from the API contract. |
| P2 | Supporting interaction patterns | Drawers, confirmation dialogs, empty states and notification surfaces | Adopt only where they improve an existing workflow and do not duplicate local primitives. |

Marketing-only sections (hero pages, testimonials, pricing, portfolios, blogs and landing-page conversion blocks) are out of scope for the authenticated ERP.

## Implemented shell refinement

The authenticated header no longer renders the separate theme-settings gear drawer. Theme switching remains available in the header, while the application settings route remains available from the profile menu. This removes a duplicate settings entry point without removing the primary settings navigation. The dashboard E2E scenario asserts that the redundant gear control is absent.

## Implemented first workflow: sellable product catalog

The Products route is the first domain table to adopt the shared data-table pattern:

- TanStack Table owns column sorting, column visibility and page navigation.
- Shared toolbar and pagination components are reused; no second table implementation or dependency is introduced.
- Search continues to call the existing catalog API after the minimum query length and debounce. The page does not silently treat the first 50 records as the complete catalog.
- The current backend contract caps the initial list at 50 and search at 100 results. This is a known API scalability boundary, not server-side pagination; do not claim exhaustive results for larger catalogs.
- The table is explicitly the sellable product catalog. It does not expose inventory balances, lots, expiry, reservations, or dispensing eligibility.

Next table candidates require a contract-first audit of the corresponding inventory, batch, supplier, purchasing and sales endpoints. In particular, server-side pagination, sorting and filtering must be added to or verified in the backend before a client-side table is presented as complete for unbounded operational data.

## Pharmacy and data-integrity constraints

- Never use generated, random, hardcoded demo, or fabricated values for operational KPIs, inventory, batches, expiry, medicine identity, prices, sales, prescriptions or patients.
- Never present stale client cache as authoritative for stock availability, batch selection, FEFO, dispensing eligibility, prices or transaction totals.
- Preserve the distinction between generic name, brand, active ingredient, strength, dosage form, pack size, manufacturer and barcode as supplied by the API.
- Backend authorization and business validation remain authoritative; hiding controls is not access control.
- Do not place patient or prescription data in URLs, logs, telemetry, browser storage or test artifacts.
- Keep loading, empty, validation, success and failure states explicit. Do not silently convert API failures into empty/healthy states.
- Use semantic design tokens; maintain light/dark themes, keyboard operation, visible focus and responsive dense-data behavior.

## Initial cleanup

The following unreferenced dashboard template modules were removed because they contained non-pharmacy sample content and/or random values and were not imported by application routes or features:

- `components/overview.tsx` — random monthly totals and hardcoded USD formatting.
- `components/analytics.tsx` and `components/analytics-chart.tsx` — fabricated traffic analytics and random chart series.
- `components/recent-sales.tsx` — hardcoded demo people, email addresses and transaction amounts.

The active dashboard implementation and its API-backed E2E coverage were not replaced or modified.

## Acceptance gates for subsequent UI PRs

1. Identify the exact route and user workflow before choosing a block.
2. Inspect the local primitive, design tokens, API contract, adjacent implementation and tests.
3. Adapt only the minimum markup/interaction needed; no competing library or unnecessary dependency.
4. Verify real API loading, empty, error and success states, including permission boundaries where relevant.
5. Verify keyboard/focus behavior, responsive layout, light/dark themes and WCAG 2.2 AA requirements applicable to the change.
6. Run the repository frontend checks: `bun run lint`, `bun run format:check`, `bun run test`, `bun run build`, plus the relevant Playwright E2E journey.
7. Report any check that could not be run. Do not merge or deploy automatically.

## Licensing and provenance

Before copying any upstream block source into this repository, review the current upstream license and attribution requirements for the exact files being adapted. The upstream repository has been identified as MIT with Commons Clause; do not redistribute the components as a standalone component library or resell them as such. Keep the upstream source link and applicable notices with any copied/adapted code. This plan itself does not vendor upstream source code.
