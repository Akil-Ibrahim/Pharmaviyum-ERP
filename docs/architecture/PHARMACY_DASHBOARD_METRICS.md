# Pharmaviyum Pharmacy Dashboard — Metric Contract

## Scope and privacy

The dashboard is an operational, pharmacy-scoped view. Every pharmacy-owned aggregate must use the pharmacy resolved by the authenticated tenant context. A global aggregate is permitted only when the authorization layer explicitly resolves a global superuser scope.

The response must not expose patient names, identifiers, prescriptions, diagnoses, or patient-level purchase histories. Aggregate dispensing classification is not a substitute for patient-facing clinical data.

## Sales and revenue

| Metric | Authoritative source | Definition |
|---|---|---|
| Sales Today | `sales` | Sum `Sale.total` for `status = completed` and `completed_at` within the pharmacy-local business day |
| Revenue (30 Days) | `sales` | Sum `Sale.total` for completed receipts in the rolling 30-day window |
| Previous Revenue (30 Days) | `sales` | Same measure for the immediately preceding 30-day window |
| Revenue Growth | Derived | Percentage change against previous 30-day revenue; null when the comparison denominator is zero |
| Average Order Value | `sales` | Completed POS revenue divided by completed receipt count in the rolling 30-day window |
| Orders (30 Days) | `sales` | Count of completed POS receipts in the rolling 30-day window |
| Revenue Trend | `sales` | Completed receipt totals grouped by pharmacy-local completion date |
| Top Products | `sales` + `sale_items` | Completed POS quantities and line totals grouped by product |

Pending-payment, cancelled, and refunded sales are excluded. A sale is treated as realized only after its state is `completed`; external payments transition to that state after successful settlement.

**Refund limitation:** the current POS schema supports a full-sale `refunded` state but does not provide a partial-refund ledger. Dashboard revenue therefore excludes fully refunded sales but cannot net partial refunds until refund transactions and allocations are modeled explicitly. Do not label the current metric as net revenue after partial refunds.

## Dispensing classification

The current Rx/OTC classification still comes from the legacy `PatientPurchase.prescription_required` aggregate. It is displayed separately as **Dispensing Classification**, not as a POS sales mix, and must not be reconciled or compared with POS revenue until product-level regulatory classification is authoritative and mapped into POS line items.

## Inventory and expiry

- Available stock is `quantity - reserved_quantity`, aggregated across lots for the selected pharmacy.
- Expired lots are excluded from sellable stock and stock coverage.
- Low-stock and stockout conditions are calculated at product level across all lots, not per lot.
- Expiry buckets are based on UTC calendar-date boundaries to match POS lot sellability.
- Inventory retail value uses current retail `Product.price`; it is not acquisition cost, inventory carrying cost, or gross margin.
- POS sale-line quantities are normalized to pack-equivalents per SKU using `Product.units_per_pack` before they feed top-product rankings, demand, days-on-hand, slow-moving, and reorder metrics.
- Days on hand is calculated per SKU from current available quantity and completed POS pack-equivalent demand, then summarized using the median to avoid adding unlike medicines together.
- Reorder attention uses observed POS demand and configured reorder levels. Supplier lead time is not inferred.

## Recent activity

The dashboard activity feed is a privacy-safe operational timeline assembled from:
- completed POS sales (`sales.completed_at`), showing the completed-sale event and amount;
- inventory lot updates (`inventory.updated_at`), showing the medicine name but no patient or staff identity;
- patient registrations (`patients.created_at`), shown only as a generic registration event.

Each source is restricted to the authenticated pharmacy scope. The feed is limited to the most recent eight events in the rolling 30-day window. It does not expose patient names, contact details, prescription information, diagnoses, or clinical history. This is an operational activity summary, not an immutable audit log.

## Time semantics

- Sale timestamps are stored as naive UTC datetimes.
- Business-day sales and daily chart buckets use the pharmacy's validated IANA timezone.
- Inventory expiry/sellability boundaries use the UTC calendar date, matching the POS policy.
- Daylight-saving transitions must be tested using independently calculated local-midnight boundaries.

## Required future capabilities

1. Add immutable refund transactions and line-level refund allocations before claiming net revenue after partial refunds.
2. Add authoritative product-level Rx/OTC classification and persist the classification snapshot on sale lines.
3. Add acquisition-cost history / lot cost layers before calculating COGS, gross profit, or gross margin.
4. Add supplier lead-time and purchase-order data before presenting predictive replenishment dates.
5. Keep metric source, period, timezone, pharmacy scope, and data freshness explicit in the UI/API contract.

## Reporting period selector

The Dashboard supports rolling reporting windows of 7, 30, 90 and 365 days. The selected period is passed as the validated `period_days` query parameter to `GET /api/v1/dashboard/summary`. The API returns selected-window revenue, previous equal-length-window revenue, percentage change, receipt count and average order value; the revenue trend uses the same selected window and the pharmacy's configured timezone. Inventory health, expiry risk, reorder attention and stock-cover KPIs remain current operational snapshots and are not recalculated as historical snapshots.
