"""Regression tests for Dashboard tenant query scoping."""

from datetime import datetime, timezone
from types import SimpleNamespace
from unittest.mock import AsyncMock, patch

import pytest
from pydantic import ValidationError
from sqlalchemy.dialects import postgresql

from src.pharmaviyum.api.v1 import dashboard
from src.pharmaviyum.api.v1.pharmacy_entities import PharmacyIn


class _Result:
    def __init__(self, rows=None):
        self._rows = rows or []

    def all(self):
        return self._rows

    def one(self):
        return SimpleNamespace(
            tracked=0,
            missing_expiry=0,
            expired=0,
            critical=0,
            warning=0,
            extended_warning=0,
            today_sales=0,
            month_revenue=0,
            revenue_30d=0,
            previous_revenue_30d=0,
            orders_30d=0,
            revenue=0,
            previous_revenue=0,
            orders=0,
            month_orders=0,
            month_completed_orders=0,
            month_prescriptions=0,
            active_patients=0,
            retail_value=0,
            items=0,
            tracked_skus=0,
            low_stock=0,
            stockout_items=0,
            near_expiry_value=0,
            item_count=0,
            stock_value=0,
        )

    def scalar_one(self):
        return 0


class _Session:
    def __init__(self):
        self.scalar = AsyncMock(return_value="UTC")
        self.statements = []

    async def execute(self, statement):
        self.statements.append(statement)
        return _Result()


def test_pharmacy_timezone_requires_a_valid_iana_identifier():
    """Reject invalid timezones before they can be persisted for a pharmacy."""
    valid = PharmacyIn(
        name="Kyiv Pharmacy",
        code="KYIV-01",
        timezone=" Europe/Kyiv ",
    )
    assert valid.timezone == "Europe/Kyiv"

    with pytest.raises(ValidationError, match="valid IANA time zone"):
        PharmacyIn(name="Invalid Pharmacy", code="INVALID-TZ", timezone="Mars/Olympus")


@pytest.mark.asyncio
async def test_dashboard_uses_pharmacy_timezone_for_local_day_and_dst_boundaries():
    """Local business-day boundaries must be converted independently across DST."""
    session = _Session()
    session.scalar.return_value = "Europe/Kyiv"
    user = SimpleNamespace(id=100, is_active=True, is_superuser=False)

    class FrozenDateTime(datetime):
        @classmethod
        def now(cls, tz=None):
            instant = cls(2026, 3, 29, 0, 30, tzinfo=timezone.utc)
            return instant if tz is None else instant.astimezone(tz)

    with (
        patch.object(dashboard, "datetime", FrozenDateTime),
        patch.object(
            dashboard,
            "resolve_pharmacy_scope",
            new=AsyncMock(return_value=42),
        ),
    ):
        result = await dashboard.get_dashboard_summary(
            current_user=user,
            session=session,
            pharmacy_id=42,
        )

    assert result["timezone"] == "Europe/Kyiv"
    assert result["as_of"] == "2026-03-29T00:30:00+00:00"

    today_sales_statement = next(
        statement for statement in session.statements if "today_sales" in str(statement)
    )
    params = today_sales_statement.compile(dialect=postgresql.dialect()).params
    # Kyiv changes from UTC+2 to UTC+3 on this date. Local midnight and
    # next local midnight therefore have different UTC offsets.
    assert datetime(2026, 3, 28, 22, 0) in params.values()
    assert datetime(2026, 3, 29, 21, 0) in params.values()

    expiry_statement = next(
        statement for statement in session.statements if "expired" in str(statement)
    )
    expiry_params = expiry_statement.compile(dialect=postgresql.dialect()).params
    # POS uses UTC midnight for sellability; Dashboard expiry buckets must use
    # the same date boundary even when the pharmacy's local day has started.
    assert datetime(2026, 3, 29, 0, 0) in expiry_params.values()
    assert datetime(2026, 3, 28, 22, 0) not in expiry_params.values()

    daily_revenue_statement = next(
        statement
        for statement in session.statements
        if "date_trunc" in str(statement).lower()
    )
    daily_sql = str(daily_revenue_statement.compile(dialect=postgresql.dialect()))
    assert "AT TIME ZONE" in daily_sql
    assert "timezone" in daily_sql.lower()


@pytest.mark.asyncio
async def test_dashboard_summary_applies_one_pharmacy_scope_to_all_aggregates():
    """Every Dashboard aggregate must be constrained to the resolved pharmacy."""
    session = _Session()
    user = SimpleNamespace(id=100, is_active=True, is_superuser=False)

    with patch.object(
        dashboard,
        "resolve_pharmacy_scope",
        new=AsyncMock(return_value=42),
    ):
        result = await dashboard.get_dashboard_summary(
            current_user=user,
            session=session,
            pharmacy_id=42,
        )

    assert result["patients"]["active"] == 0
    assert result["patients"]["with_purchases_in_period"] == 0
    assert result["sales"]["today"] == 0
    assert result["sales"]["revenue_30d"] == 0
    assert result["sales"]["previous_revenue_30d"] == 0
    assert result["sales"]["revenue_growth_30d"] is None
    assert result["sales"]["selected_period"]["days"] == 30
    assert result["sales"]["selected_period"]["revenue"] == 0
    assert result["sales"]["average_order_value_30d"] == 0
    assert result["sales"]["orders_30d"] == 0
    assert result["sales"]["daily_revenue"] == []
    assert result["recent_activity"] == []
    assert result["inventory"]["items"] == 0
    assert result["inventory"]["tracked_skus"] == 0
    assert result["inventory"]["stock_health_pct"] is None
    assert result["inventory"]["expiry_health_pct"] is None
    assert "patient_purchases" not in result
    assert "patient_medications" not in result

    sql_statements = [
        str(statement.compile(dialect=postgresql.dialect()))
        for statement in session.statements
    ]

    activity_sql = next(sql for sql in sql_statements if "UNION ALL" in sql.upper())
    assert "sales.pharmacy_id = " in activity_sql
    assert "inventory.pharmacy_id = " in activity_sql
    assert "patients.pharmacy_id = " in activity_sql
    assert "patients.full_name" not in activity_sql
    assert "patients.id" not in activity_sql

    # Transactional revenue and demand aggregates must use completed POS sales
    # and carry the resolved pharmacy scope directly on the Sale row.
    pos_queries = [
        sql for sql in sql_statements if "sales." in sql or "sale_items." in sql
    ]
    assert len(pos_queries) >= 7
    assert all("sales.pharmacy_id = " in sql for sql in pos_queries)
    assert all("sales.status =" in sql for sql in pos_queries)
    # Every bounded POS period must also exclude future-dated completions.
    assert all(
        "sales.completed_at <= " in sql
        for sql in pos_queries
        if "sales.completed_at >=" in sql
    )
    order_month_sql = next(sql for sql in sql_statements if "month_orders" in sql)
    assert "orders.created_at >=" in order_month_sql
    assert "orders.created_at <=" in order_month_sql
    prescription_month_sql = next(
        sql for sql in sql_statements if "month_prescriptions" in sql
    )
    assert "prescriptions.created_at >=" in prescription_month_sql
    assert "prescriptions.created_at <=" in prescription_month_sql

    patient_purchase_sql = next(
        sql
        for sql in sql_statements
        if "count(distinct(patient_purchases.patient_id))" in sql.lower()
    )
    assert "patient_purchases.purchased_at >=" in patient_purchase_sql
    assert "patient_purchases.purchased_at <=" in patient_purchase_sql
    assert "patients.pharmacy_id =" in patient_purchase_sql
    assert "patients.full_name" not in patient_purchase_sql

    sales_category_sql = next(
        sql
        for sql in sql_statements
        if "AS category" in sql and "prescription_required" in sql
    )
    assert "patients.pharmacy_id = " in sales_category_sql
    assert "GROUP BY CASE WHEN" in sales_category_sql
    assert "GROUP BY category" not in sales_category_sql

    # Inventory aggregates must constrain Inventory directly. Top-products
    # stock is pre-aggregated and joined rather than correlated per product.
    inventory_queries = [sql for sql in sql_statements if "inventory" in sql]
    assert inventory_queries
    assert all("pharmacy_id = " in sql for sql in inventory_queries)
    top_products_sql = next(
        sql for sql in sql_statements if "LIMIT" in sql and "sale_items.quantity" in sql
    )
    assert "GROUP BY inventory.product_id" in top_products_sql
    assert "products.units_per_pack" in top_products_sql

    # The resolved tenant value must be bound to the same SQL predicate rather
    # than merely mentioning a pharmacy column.
    pos_params = [
        statement.compile(dialect=postgresql.dialect()).params
        for statement in session.statements
        if "sales." in str(statement.compile(dialect=postgresql.dialect()))
    ]
    assert all(42 in params.values() for params in pos_params)

    inventory_params = [
        statement.compile(dialect=postgresql.dialect()).params
        for statement in session.statements
        if "inventory" in str(statement.compile(dialect=postgresql.dialect()))
    ]
    assert all(42 in params.values() for params in inventory_params)

    # KPI aggregates are captured as execute() statements so multiple
    # metrics share one database round trip.
    assert any(
        "sales.pharmacy_id" in sql for sql in sql_statements if "today_sales" in sql
    )
    assert any(
        "patients.pharmacy_id" in sql for sql in sql_statements if "month_orders" in sql
    )
    assert any(
        "inventory.pharmacy_id" in sql
        for sql in sql_statements
        if "retail_value" in sql or "low_stock" in sql
    )


@pytest.mark.asyncio
async def test_dashboard_summary_keeps_superuser_global_scope_unfiltered():
    """A superuser global scope must not add a pharmacy filter."""
    session = _Session()
    user = SimpleNamespace(id=1, is_active=True, is_superuser=True)

    with patch.object(
        dashboard,
        "resolve_pharmacy_scope",
        new=AsyncMock(return_value=None),
    ):
        await dashboard.get_dashboard_summary(
            current_user=user,
            session=session,
            pharmacy_id=None,
        )

    sql_statements = [
        str(statement.compile(dialect=postgresql.dialect()))
        for statement in session.statements
    ]
    all_sql = sql_statements
    assert all("pharmacy_id" not in sql for sql in all_sql)


@pytest.mark.asyncio
async def test_dashboard_summary_excludes_patient_level_data():
    """The operational dashboard must not expose patient identity or medication history."""
    session = _Session()
    user = SimpleNamespace(id=100, is_active=True, is_superuser=False)

    with patch.object(
        dashboard,
        "resolve_pharmacy_scope",
        new=AsyncMock(return_value=42),
    ):
        result = await dashboard.get_dashboard_summary(
            current_user=user,
            session=session,
            pharmacy_id=42,
        )

    assert "patient_purchases" not in result
    assert "patient_medications" not in result
    sql_statements = [
        str(statement.compile(dialect=postgresql.dialect()))
        for statement in session.statements
    ]
    assert all("patient_conditions" not in sql for sql in sql_statements)
    assert all("patients.full_name" not in sql for sql in sql_statements)
    assert any(
        "count(distinct(patient_purchases.patient_id))" in sql.lower()
        for sql in sql_statements
    )


@pytest.mark.asyncio
async def test_dashboard_expiry_policy_uses_available_lots_and_exact_dates():
    """Expiry buckets count positive lots using exact 90-day and 365-day cutoffs."""
    session = _Session()
    user = SimpleNamespace(id=100, is_active=True, is_superuser=False)

    with patch.object(
        dashboard,
        "resolve_pharmacy_scope",
        new=AsyncMock(return_value=42),
    ):
        await dashboard.get_dashboard_summary(
            current_user=user,
            session=session,
            pharmacy_id=42,
        )

    expiry_statement = next(
        statement
        for statement in session.statements
        if "extended_warning" in str(statement)
    )
    compiled = expiry_statement.compile(dialect=postgresql.dialect())
    expiry_sql = str(
        expiry_statement.compile(
            dialect=postgresql.dialect(),
            compile_kwargs={"literal_binds": True},
        )
    ).lower()

    assert "inventory.expires_at <" in expiry_sql
    assert "inventory.expires_at >=" in expiry_sql
    assert "inventory.expires_at <=" in expiry_sql
    assert "inventory.expires_at >" in expiry_sql
    assert "inventory.quantity - inventory.reserved_quantity > 0" in expiry_sql
    assert "extended_warning" in expiry_sql

    cutoff_values = [
        value for value in compiled.params.values() if isinstance(value, datetime)
    ]
    assert len(set(cutoff_values)) >= 3


@pytest.mark.asyncio
async def test_dashboard_stockout_is_aggregated_across_unexpired_lots():
    """A depleted lot must not make a product a stockout when another lot has stock."""
    session = _Session()
    user = SimpleNamespace(id=100, is_active=True, is_superuser=False)

    with patch.object(
        dashboard,
        "resolve_pharmacy_scope",
        new=AsyncMock(return_value=42),
    ):
        await dashboard.get_dashboard_summary(
            current_user=user,
            session=session,
            pharmacy_id=42,
        )

    sql_statements = [
        str(statement.compile(dialect=postgresql.dialect())).lower()
        for statement in session.statements
    ]
    stockout_sql = next(
        sql
        for sql in sql_statements
        if "group by inventory.product_id" in sql and "count(*)" in sql
    )
    assert "having sum(case" in stockout_sql
    assert "inventory.expires_at is null" in stockout_sql
    assert "inventory.expires_at >=" in stockout_sql
    assert "inventory.pharmacy_id =" in stockout_sql

    low_stock_sql = next(
        sql for sql in sql_statements if "max(inventory.reorder_level)" in sql
    )
    assert "group by inventory.product_id" in low_stock_sql
    assert "having sum(case" in low_stock_sql
    assert "inventory.pharmacy_id =" in low_stock_sql

    reorder_sql = next(
        sql for sql in sql_statements if "available_units" in sql and "packs_30d" in sql
    )
    assert "having sum(case" in reorder_sql
    assert "inventory.expires_at is null" in reorder_sql
    assert "inventory.expires_at >=" in reorder_sql


@pytest.mark.asyncio
async def test_dashboard_uses_per_sku_coverage_and_unlimited_slow_moving_summary():
    """Coverage is computed per medicine; headline slow-moving count is not capped at five."""
    session = _Session()
    user = SimpleNamespace(id=100, is_active=True, is_superuser=False)

    with patch.object(
        dashboard,
        "resolve_pharmacy_scope",
        new=AsyncMock(return_value=42),
    ):
        result = await dashboard.get_dashboard_summary(
            current_user=user,
            session=session,
            pharmacy_id=42,
        )

    sql_statements = [
        str(statement.compile(dialect=postgresql.dialect())).lower()
        for statement in session.statements
    ]
    coverage_sql = next(sql for sql in sql_statements if "having coalesce" in sql)
    assert "group by products.id" in coverage_sql
    assert "inventory.pharmacy_id =" in coverage_sql
    assert "having coalesce" in coverage_sql
    assert "case when" in coverage_sql

    inventory_value_sql = next(sql for sql in sql_statements if "retail_value" in sql)
    assert "count(distinct inventory.product_id)" in inventory_value_sql
    assert "inventory.expires_at is null" in inventory_value_sql
    assert "inventory.expires_at >=" in inventory_value_sql

    slow_summary_sql = next(
        sql for sql in sql_statements if "item_count" in sql and "stock_value" in sql
    )
    assert "count(" in slow_summary_sql
    assert "sum(" in slow_summary_sql
    assert "limit" not in slow_summary_sql
    assert result["attention"]["slow_moving_items"] == 0
