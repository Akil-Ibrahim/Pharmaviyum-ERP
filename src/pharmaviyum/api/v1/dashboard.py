"""Tenant-aware operational metrics for the pharmacy dashboard."""

from datetime import date, datetime, time, timedelta, timezone
from statistics import median
from zoneinfo import ZoneInfo, ZoneInfoNotFoundError

from fastapi import APIRouter, HTTPException, Query, status
from sqlalchemy import Numeric, case, cast, func, literal, select, union_all

from src.pharmaviyum.models.inventory import Inventory
from src.pharmaviyum.models.order import Order
from src.pharmaviyum.models.patients import Patient, PatientPurchase
from src.pharmaviyum.models.pharmacy import Pharmacy
from src.pharmaviyum.models.pos import Sale, SaleItem
from src.pharmaviyum.models.prescription import Prescription
from src.pharmaviyum.models.product import Product
from src.pharmaviyum.modules.auth.deps import CurrentUser, SessionDep
from src.pharmaviyum.modules.auth.models import PharmacyMembership
from src.pharmaviyum.modules.auth.tenant import resolve_pharmacy_scope

router = APIRouter(prefix="/api/v1/dashboard", tags=["Dashboard"])


@router.get("/context")
async def get_dashboard_context(
    current_user: CurrentUser,
    session: SessionDep,
) -> dict:
    """List active pharmacy tenants available to the authenticated user."""
    pharmacy_query = select(Pharmacy.id, Pharmacy.name).where(
        Pharmacy.is_active.is_(True)
    )
    if not current_user.is_superuser:
        pharmacy_query = pharmacy_query.join(
            PharmacyMembership,
            PharmacyMembership.pharmacy_id == Pharmacy.id,
        ).where(
            PharmacyMembership.user_id == current_user.id,
            PharmacyMembership.is_active.is_(True),
        )

    result = await session.execute(pharmacy_query.order_by(Pharmacy.name))
    return {
        "pharmacies": [
            {"id": pharmacy_id, "name": name} for pharmacy_id, name in result.all()
        ]
    }


@router.get("/summary")
async def get_dashboard_summary(
    current_user: CurrentUser,
    session: SessionDep,
    pharmacy_id: int | None = Query(default=None, gt=0),
    period_days: int = Query(default=30, ge=7, le=365),
) -> dict:
    """Return tenant-scoped pharmacy operations metrics.

    Realized revenue and product demand come from completed POS sales.
    PatientPurchase remains a separate legacy dispensing-classification source
    until product-level Rx/OTC metadata is authoritative.
    """

    if period_days not in {7, 30, 90, 365}:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail="period_days must be one of 7, 30, 90 or 365",
        )

    scope = await resolve_pharmacy_scope(pharmacy_id, current_user, session)
    pharmacy_timezone = "UTC"
    if scope is not None:
        configured_timezone = await session.scalar(
            select(Pharmacy.timezone).where(Pharmacy.id == scope)
        )
        if not configured_timezone:
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail="The selected pharmacy has no configured timezone",
            )
        pharmacy_timezone = configured_timezone

    try:
        business_timezone = ZoneInfo(pharmacy_timezone)
    except (ZoneInfoNotFoundError, ValueError) as exc:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="The selected pharmacy has an invalid IANA timezone",
        ) from exc

    now_utc = datetime.now(timezone.utc)
    now = now_utc.replace(tzinfo=None)
    local_today = now_utc.astimezone(business_timezone).date()

    def local_midnight_utc_naive(day: date) -> datetime:
        return (
            datetime.combine(day, time.min, tzinfo=business_timezone)
            .astimezone(timezone.utc)
            .replace(tzinfo=None)
        )

    today_start = local_midnight_utc_naive(local_today)
    tomorrow_start = local_midnight_utc_naive(local_today + timedelta(days=1))
    month_start = local_midnight_utc_naive(local_today.replace(day=1))
    # POS treats lot expiry as a UTC calendar-date boundary. Keep every
    # dashboard sellability/expiry calculation on that same boundary; pharmacy
    # local midnight remains reserved for business-day sales and reporting.
    expiry_today_start = now.replace(hour=0, minute=0, second=0, microsecond=0)
    red_cutoff = expiry_today_start + timedelta(days=90)
    yellow_cutoff = expiry_today_start + timedelta(days=365)
    slow_moving_cutoff = now - timedelta(days=90)

    patient_scope = select(Patient.id)
    if scope is not None:
        patient_scope = patient_scope.where(Patient.pharmacy_id == scope)

    completed_sales_base = select(Sale).where(
        Sale.status == "completed",
        Sale.completed_at.is_not(None),
        Sale.completed_at <= now,
    )
    order_base = select(Order).join(Patient, Patient.id == Order.patient_id)
    prescription_base = select(Prescription).join(
        Patient, Patient.id == Prescription.patient_id
    )

    if scope is not None:
        completed_sales_base = completed_sales_base.where(Sale.pharmacy_id == scope)
        order_base = order_base.where(Patient.pharmacy_id == scope)
        prescription_base = prescription_base.where(Patient.pharmacy_id == scope)

    # A rolling 30-day comparison avoids partial-month bias. Sale is one row
    # per completed receipt, so order counts do not need receipt-line de-duplication.
    period_30d_start = now - timedelta(days=30)
    previous_30d_start = now - timedelta(days=60)
    sales_period_query = completed_sales_base.with_only_columns(
        func.coalesce(
            func.sum(
                case((Sale.completed_at >= period_30d_start, Sale.total), else_=0)
            ),
            0,
        ).label("revenue_30d"),
        func.coalesce(
            func.sum(
                case(
                    (
                        (Sale.completed_at >= previous_30d_start)
                        & (Sale.completed_at < period_30d_start),
                        Sale.total,
                    ),
                    else_=0,
                )
            ),
            0,
        ).label("previous_revenue_30d"),
        func.count(Sale.id)
        .filter(Sale.completed_at >= period_30d_start)
        .label("orders_30d"),
    )

    selected_period_start = now - timedelta(days=period_days)
    previous_selected_period_start = now - timedelta(days=period_days * 2)
    selected_sales_period_query = completed_sales_base.with_only_columns(
        func.coalesce(
            func.sum(
                case((Sale.completed_at >= selected_period_start, Sale.total), else_=0)
            ),
            0,
        ).label("revenue"),
        func.coalesce(
            func.sum(
                case(
                    (
                        (Sale.completed_at >= previous_selected_period_start)
                        & (Sale.completed_at < selected_period_start),
                        Sale.total,
                    ),
                    else_=0,
                )
            ),
            0,
        ).label("previous_revenue"),
        func.count(Sale.id)
        .filter(Sale.completed_at >= selected_period_start)
        .label("orders"),
    )

    # POS completion timestamps are stored as naive UTC. Convert them to the
    # pharmacy timezone before grouping so the chart follows local business days.
    local_sale_day = func.date_trunc(
        "day",
        func.timezone(
            pharmacy_timezone,
            Sale.completed_at.op("AT TIME ZONE")("UTC"),
        ),
    )
    daily_revenue_query = (
        select(
            local_sale_day.label("day"),
            func.coalesce(func.sum(Sale.total), 0).label("revenue"),
        )
        .select_from(Sale)
        .where(
            Sale.status == "completed",
            Sale.completed_at.is_not(None),
            Sale.completed_at >= selected_period_start,
            Sale.completed_at <= now,
        )
        .group_by(local_sale_day)
        .order_by(local_sale_day)
    )

    sales_kpi_query = completed_sales_base.with_only_columns(
        func.coalesce(
            func.sum(
                case(
                    (
                        (Sale.completed_at >= today_start)
                        & (Sale.completed_at < tomorrow_start),
                        Sale.total,
                    ),
                    else_=0,
                )
            ),
            0,
        ).label("today_sales"),
        func.coalesce(
            func.sum(case((Sale.completed_at >= month_start, Sale.total), else_=0)),
            0,
        ).label("month_revenue"),
    )

    order_kpi_query = order_base.with_only_columns(
        func.count(Order.id)
        .filter((Order.created_at >= month_start) & (Order.created_at <= now))
        .label("month_orders"),
        func.count(Order.id)
        .filter(
            (Order.created_at >= month_start)
            & (Order.created_at <= now)
            & (Order.status == "completed")
        )
        .label("month_completed_orders"),
    )

    prescription_kpi_query = prescription_base.with_only_columns(
        func.count(Prescription.id)
        .filter(
            (Prescription.created_at >= month_start) & (Prescription.created_at <= now)
        )
        .label("month_prescriptions")
    )

    patient_kpi_query = select(
        func.count(Patient.id)
        .filter(Patient.is_active.is_(True))
        .label("active_patients")
    ).where(Patient.id.in_(patient_scope))

    # PatientPurchase is a legacy patient-linked dispensing history, not a POS
    # receipt relation. Report distinct patients with recorded purchases in the
    # selected window separately; never imply anonymous POS receipts are patients.
    patients_with_purchases_query = (
        select(func.count(func.distinct(PatientPurchase.patient_id)))
        .select_from(PatientPurchase)
        .join(Patient, Patient.id == PatientPurchase.patient_id)
        .where(
            PatientPurchase.purchased_at >= selected_period_start,
            PatientPurchase.purchased_at <= now,
        )
    )
    if scope is not None:
        patients_with_purchases_query = patients_with_purchases_query.where(
            Patient.pharmacy_id == scope
        )

    sales_category_expression = case(
        (PatientPurchase.prescription_required.is_(True), "Rx"), else_="OTC"
    )
    sales_category_query = (
        select(
            sales_category_expression.label("category"),
            func.count(PatientPurchase.id).label("lines"),
            func.coalesce(func.sum(PatientPurchase.dispensed_packs), 0).label("packs"),
            func.coalesce(
                func.sum(PatientPurchase.quantity * PatientPurchase.unit_price), 0
            ).label("revenue"),
        )
        .join(Patient, Patient.id == PatientPurchase.patient_id)
        .where(
            PatientPurchase.purchased_at >= month_start,
            PatientPurchase.purchased_at <= now,
        )
        .group_by(sales_category_expression)
    )

    inventory_stock_query = select(
        Inventory.product_id,
        func.coalesce(
            func.sum(
                case(
                    (
                        Inventory.expires_at.is_(None)
                        | (Inventory.expires_at >= expiry_today_start),
                        Inventory.quantity - Inventory.reserved_quantity,
                    ),
                    else_=0,
                )
            ),
            0,
        ).label("stock"),
    ).group_by(Inventory.product_id)
    if scope is not None:
        inventory_stock_query = inventory_stock_query.where(
            Inventory.pharmacy_id == scope
        )

    inventory_stock_subquery = inventory_stock_query.subquery()
    sale_packs = cast(SaleItem.quantity, Numeric(12, 2)) / Product.units_per_pack

    top_products_query = (
        select(
            Product.id,
            Product.name,
            func.coalesce(func.sum(sale_packs), 0).label("packs"),
            func.coalesce(func.sum(SaleItem.line_total), 0).label("revenue"),
            func.coalesce(inventory_stock_subquery.c.stock, 0).label("stock"),
        )
        .join(SaleItem, SaleItem.product_id == Product.id)
        .join(Sale, Sale.id == SaleItem.sale_id)
        .where(
            Sale.status == "completed",
            Sale.completed_at.is_not(None),
            Sale.completed_at >= month_start,
            Sale.completed_at <= now,
        )
        .outerjoin(
            inventory_stock_subquery,
            inventory_stock_subquery.c.product_id == Product.id,
        )
        .group_by(Product.id, Product.name, inventory_stock_subquery.c.stock)
        .order_by(func.sum(sale_packs).desc())
        .limit(10)
    )

    available_units = Inventory.quantity - Inventory.reserved_quantity
    has_available_stock = available_units > 0
    expiry_query = select(
        func.count(Inventory.id)
        .filter(Inventory.expires_at.is_(None) & has_available_stock)
        .label("missing_expiry"),
        func.count(Inventory.id)
        .filter(Inventory.expires_at.is_not(None) & has_available_stock)
        .label("tracked"),
        func.count(Inventory.id)
        .filter(
            Inventory.expires_at.is_not(None)
            & (Inventory.expires_at < expiry_today_start)
            & has_available_stock
        )
        .label("expired"),
        func.count(Inventory.id)
        .filter(
            Inventory.expires_at.is_not(None)
            & (Inventory.expires_at >= expiry_today_start)
            & (Inventory.expires_at <= red_cutoff)
            & has_available_stock
        )
        .label("critical"),
        func.count(Inventory.id)
        .filter(
            Inventory.expires_at.is_not(None)
            & (Inventory.expires_at > red_cutoff)
            & (Inventory.expires_at <= yellow_cutoff)
            & has_available_stock
        )
        .label("warning"),
        func.count(Inventory.id)
        .filter(
            Inventory.expires_at.is_not(None)
            & (Inventory.expires_at > yellow_cutoff)
            & has_available_stock
        )
        .label("extended_warning"),
    )

    if scope is not None:
        sales_category_query = sales_category_query.where(Patient.pharmacy_id == scope)
        top_products_query = top_products_query.where(Sale.pharmacy_id == scope)
        expiry_query = expiry_query.where(Inventory.pharmacy_id == scope)

    if scope is not None:
        daily_revenue_query = daily_revenue_query.where(Sale.pharmacy_id == scope)

    sales_kpi = (await session.execute(sales_kpi_query)).one()
    sales_period = (await session.execute(sales_period_query)).one()
    selected_sales_period = (await session.execute(selected_sales_period_query)).one()
    daily_revenue = (await session.execute(daily_revenue_query)).all()
    order_kpi = (await session.execute(order_kpi_query)).one()
    prescription_kpi = (await session.execute(prescription_kpi_query)).one()
    patient_kpi = (await session.execute(patient_kpi_query)).one()
    patients_with_purchases = (
        await session.execute(patients_with_purchases_query)
    ).scalar_one()

    sales_category = (await session.execute(sales_category_query)).all()
    top_products = (await session.execute(top_products_query)).all()

    inventory_kpi_query = (
        select(
            func.coalesce(
                func.sum(
                    case(
                        (
                            Inventory.expires_at.is_(None)
                            | (Inventory.expires_at >= expiry_today_start),
                            (Inventory.quantity - Inventory.reserved_quantity)
                            * Product.price,
                        ),
                        else_=0,
                    )
                ),
                0,
            ).label("retail_value"),
            func.count(func.distinct(Inventory.product_id))
            .filter(
                (Inventory.quantity - Inventory.reserved_quantity) > 0,
                Inventory.expires_at.is_(None)
                | (Inventory.expires_at >= expiry_today_start),
            )
            .label("items"),
            func.count(func.distinct(Inventory.product_id)).label("tracked_skus"),
        )
        .select_from(Inventory)
        .join(Product, Product.id == Inventory.product_id)
    )
    if scope is not None:
        inventory_kpi_query = inventory_kpi_query.where(Inventory.pharmacy_id == scope)

    inventory_kpi = (await session.execute(inventory_kpi_query)).one()
    expiry = (await session.execute(expiry_query)).one()

    # Inventory runway: compare current available stock with the last 30 days
    # of completed POS demand. We intentionally do not calculate inventory
    # turnover here because Product has no cost-of-goods field yet.
    demand_30d_query = (
        select(func.coalesce(func.sum(sale_packs), 0).label("packs_30d"))
        .select_from(SaleItem)
        .join(Sale, Sale.id == SaleItem.sale_id)
        .join(Product, Product.id == SaleItem.product_id)
        .where(
            Sale.status == "completed",
            Sale.completed_at.is_not(None),
            Sale.completed_at >= now - timedelta(days=30),
            Sale.completed_at <= now,
        )
    )
    if scope is not None:
        demand_30d_query = demand_30d_query.where(Sale.pharmacy_id == scope)

    demand_30d = (await session.execute(demand_30d_query)).scalar_one() or 0
    expired_value_query = (
        select(
            func.coalesce(
                func.sum(
                    (Inventory.quantity - Inventory.reserved_quantity) * Product.price
                ),
                0,
            )
        )
        .select_from(Inventory)
        .join(Product, Product.id == Inventory.product_id)
        .where(
            Inventory.expires_at.is_not(None),
            Inventory.expires_at < expiry_today_start,
            (Inventory.quantity - Inventory.reserved_quantity) > 0,
        )
    )
    if scope is not None:
        expired_value_query = expired_value_query.where(Inventory.pharmacy_id == scope)
    expired_value = (await session.execute(expired_value_query)).scalar_one() or 0

    # Determine stockout at product level across all lots. An empty lot must
    # not mark a medicine out of stock when another unexpired lot is available.
    stockout_stock_expression = case(
        (
            Inventory.expires_at.is_(None)
            | (Inventory.expires_at >= expiry_today_start),
            available_units,
        ),
        else_=0,
    )
    # Low stock is a product-level condition, not a per-lot count.
    low_stock_products_query = (
        select(Inventory.product_id)
        .group_by(Inventory.product_id)
        .having(
            func.sum(stockout_stock_expression) <= func.max(Inventory.reorder_level)
        )
    )
    if scope is not None:
        low_stock_products_query = low_stock_products_query.where(
            Inventory.pharmacy_id == scope
        )
    low_stock_count_query = select(func.count()).select_from(
        low_stock_products_query.subquery()
    )
    low_stock_count = (await session.execute(low_stock_count_query)).scalar_one()
    stockout_products_query = (
        select(Inventory.product_id)
        .group_by(Inventory.product_id)
        .having(func.sum(stockout_stock_expression) <= 0)
    )
    if scope is not None:
        stockout_products_query = stockout_products_query.where(
            Inventory.pharmacy_id == scope
        )
    stockout_products = stockout_products_query.subquery()
    stockout_count_query = select(func.count()).select_from(stockout_products)

    attention_query = (
        select(
            func.coalesce(
                func.sum(
                    case(
                        (
                            Inventory.expires_at.is_not(None)
                            & (Inventory.expires_at >= expiry_today_start)
                            & (Inventory.expires_at <= yellow_cutoff)
                            & has_available_stock,
                            available_units * Product.price,
                        ),
                        else_=0,
                    )
                ),
                0,
            ).label("near_expiry_value"),
        )
        .select_from(Inventory)
        .join(Product, Product.id == Inventory.product_id)
    )
    if scope is not None:
        attention_query = attention_query.where(Inventory.pharmacy_id == scope)

    recent_sales_query = (
        select(
            SaleItem.product_id.label("product_id"),
            func.coalesce(func.sum(sale_packs), 0).label("recent_packs"),
        )
        .select_from(SaleItem)
        .join(Sale, Sale.id == SaleItem.sale_id)
        .join(Product, Product.id == SaleItem.product_id)
        .where(
            Sale.status == "completed",
            Sale.completed_at.is_not(None),
            Sale.completed_at >= slow_moving_cutoff,
            Sale.completed_at <= now,
        )
        .group_by(SaleItem.product_id)
    )
    if scope is not None:
        recent_sales_query = recent_sales_query.where(Sale.pharmacy_id == scope)
    recent_sales = recent_sales_query.subquery()

    # Procurement attention: products approaching their configured reorder level.
    # Completed POS quantities estimate runway; supplier lead times are not invented.
    product_demand_30d_query = (
        select(
            SaleItem.product_id.label("product_id"),
            func.coalesce(func.sum(sale_packs), 0).label("packs_30d"),
        )
        .select_from(SaleItem)
        .join(Sale, Sale.id == SaleItem.sale_id)
        .join(Product, Product.id == SaleItem.product_id)
        .where(
            Sale.status == "completed",
            Sale.completed_at.is_not(None),
            Sale.completed_at >= now - timedelta(days=30),
            Sale.completed_at <= now,
        )
        .group_by(SaleItem.product_id)
    )
    if scope is not None:
        product_demand_30d_query = product_demand_30d_query.where(
            Sale.pharmacy_id == scope
        )
    product_demand_30d = product_demand_30d_query.subquery()

    reorder_attention_query = (
        select(
            Product.id,
            Product.name,
            Product.units_per_pack,
            func.max(Inventory.reorder_level).label("reorder_level"),
            func.coalesce(
                func.sum(
                    case(
                        (
                            Inventory.expires_at.is_(None)
                            | (Inventory.expires_at >= expiry_today_start),
                            Inventory.quantity - Inventory.reserved_quantity,
                        ),
                        else_=0,
                    )
                ),
                0,
            ).label("available_units"),
            func.coalesce(product_demand_30d.c.packs_30d, 0).label("packs_30d"),
            func.coalesce(
                func.sum(
                    case(
                        (
                            Inventory.expires_at.is_(None)
                            | (Inventory.expires_at >= expiry_today_start),
                            (Inventory.quantity - Inventory.reserved_quantity)
                            * Product.price,
                        ),
                        else_=0,
                    )
                ),
                0,
            ).label("stock_value"),
        )
        .select_from(Product)
        .join(Inventory, Inventory.product_id == Product.id)
        .outerjoin(product_demand_30d, product_demand_30d.c.product_id == Product.id)
        .group_by(
            Product.id,
            Product.name,
            Product.units_per_pack,
            product_demand_30d.c.packs_30d,
        )
        .having(
            func.sum(stockout_stock_expression) <= func.max(Inventory.reorder_level)
        )
        .order_by(
            func.sum(stockout_stock_expression).asc(),
            product_demand_30d.c.packs_30d.desc(),
        )
        .limit(5)
    )
    if scope is not None:
        reorder_attention_query = reorder_attention_query.where(
            Inventory.pharmacy_id == scope
        )

    slow_moving_base_query = (
        select(
            Product.id,
            Product.name,
            func.coalesce(recent_sales.c.recent_packs, 0).label("recent_packs"),
            func.coalesce(func.sum(stockout_stock_expression), 0).label("stock"),
            func.coalesce(
                func.sum(
                    case(
                        (
                            Inventory.expires_at.is_(None)
                            | (Inventory.expires_at >= expiry_today_start),
                            available_units * Product.price,
                        ),
                        else_=0,
                    )
                ),
                0,
            ).label("stock_value"),
        )
        .select_from(Product)
        .join(Inventory, Inventory.product_id == Product.id)
        .outerjoin(recent_sales, recent_sales.c.product_id == Product.id)
        .group_by(Product.id, Product.name, recent_sales.c.recent_packs)
        .having(
            (func.coalesce(recent_sales.c.recent_packs, 0) == 0)
            & (func.sum(stockout_stock_expression) > 0)
        )
    )
    if scope is not None:
        slow_moving_base_query = slow_moving_base_query.where(
            Inventory.pharmacy_id == scope
        )
    slow_moving_subquery = slow_moving_base_query.subquery()
    slow_moving_summary_query = select(
        func.count(slow_moving_subquery.c.id).label("item_count"),
        func.coalesce(func.sum(slow_moving_subquery.c.stock_value), 0).label(
            "stock_value"
        ),
    )
    slow_moving_query = (
        select(slow_moving_subquery)
        .order_by(slow_moving_subquery.c.stock_value.desc())
        .limit(5)
    )

    # Days of stock is calculated per SKU first, then summarized as the median.
    # Summing packs across unrelated medicines would produce a misleading KPI.
    sku_coverage_query = (
        select(
            Product.units_per_pack.label("units_per_pack"),
            func.coalesce(
                func.sum(
                    case(
                        (
                            Inventory.expires_at.is_(None)
                            | (Inventory.expires_at >= expiry_today_start),
                            available_units,
                        ),
                        else_=0,
                    )
                ),
                0,
            ).label("available_units"),
            func.coalesce(product_demand_30d.c.packs_30d, 0).label("packs_30d"),
        )
        .select_from(Product)
        .join(Inventory, Inventory.product_id == Product.id)
        .outerjoin(
            product_demand_30d,
            product_demand_30d.c.product_id == Product.id,
        )
        .group_by(
            Product.id,
            Product.units_per_pack,
            product_demand_30d.c.packs_30d,
        )
        .having(func.coalesce(product_demand_30d.c.packs_30d, 0) > 0)
    )
    if scope is not None:
        sku_coverage_query = sku_coverage_query.where(Inventory.pharmacy_id == scope)
    # Build a privacy-safe activity feed from operational records. Patient
    # identity and clinical details are deliberately excluded from this payload.
    activity_sales = select(
        literal("sale").label("event_type"),
        Sale.completed_at.label("occurred_at"),
        Sale.total.label("amount"),
        literal(None).label("description"),
    ).where(
        Sale.status == "completed",
        Sale.completed_at.is_not(None),
        Sale.completed_at >= now - timedelta(days=30),
        Sale.completed_at <= now,
    )
    activity_stock = (
        select(
            literal("stock_updated").label("event_type"),
            Inventory.updated_at.label("occurred_at"),
            literal(None).label("amount"),
            Product.name.label("description"),
        )
        .select_from(Inventory)
        .join(Product, Product.id == Inventory.product_id)
        .where(
            Inventory.updated_at >= now - timedelta(days=30),
            Inventory.updated_at <= now,
        )
    )
    activity_patients = select(
        literal("patient_registered").label("event_type"),
        Patient.created_at.label("occurred_at"),
        literal(None).label("amount"),
        literal(None).label("description"),
    ).where(
        Patient.created_at >= now - timedelta(days=30),
        Patient.created_at <= now,
    )
    if scope is not None:
        activity_sales = activity_sales.where(Sale.pharmacy_id == scope)
        activity_stock = activity_stock.where(Inventory.pharmacy_id == scope)
        activity_patients = activity_patients.where(Patient.pharmacy_id == scope)

    activity_union = union_all(
        activity_sales,
        activity_stock,
        activity_patients,
    ).subquery()
    recent_activity_query = (
        select(activity_union).order_by(activity_union.c.occurred_at.desc()).limit(8)
    )
    recent_activity_rows = (await session.execute(recent_activity_query)).all()

    coverage_rows = (await session.execute(sku_coverage_query)).all()
    sku_days_on_hand = [
        (float(row.available_units or 0) / float(row.units_per_pack))
        / (float(row.packs_30d) / 30.0)
        for row in coverage_rows
        if row.units_per_pack and row.packs_30d
    ]
    days_on_hand = round(median(sku_days_on_hand), 1) if sku_days_on_hand else None

    attention = (await session.execute(attention_query)).one()
    stockout_items = (await session.execute(stockout_count_query)).scalar_one()
    slow_moving_summary = (await session.execute(slow_moving_summary_query)).one()
    slow_moving = (await session.execute(slow_moving_query)).all()

    return {
        "as_of": now_utc.isoformat(),
        "timezone": pharmacy_timezone,
        "patients": {
            "active": int(patient_kpi.active_patients or 0),
            "with_purchases_in_period": int(patients_with_purchases or 0),
        },
        "sales": {
            "today": round(float(sales_kpi.today_sales or 0), 2),
            "revenue_30d": round(float(sales_period.revenue_30d or 0), 2),
            "previous_revenue_30d": round(
                float(sales_period.previous_revenue_30d or 0), 2
            ),
            "revenue_growth_30d": (
                round(
                    (
                        float(sales_period.revenue_30d or 0)
                        - float(sales_period.previous_revenue_30d or 0)
                    )
                    / float(sales_period.previous_revenue_30d)
                    * 100,
                    1,
                )
                if float(sales_period.previous_revenue_30d or 0) > 0
                else None
            ),
            "selected_period": {
                "days": period_days,
                "revenue": round(float(selected_sales_period.revenue or 0), 2),
                "previous_revenue": round(
                    float(selected_sales_period.previous_revenue or 0), 2
                ),
                "growth_pct": (
                    round(
                        (
                            float(selected_sales_period.revenue or 0)
                            - float(selected_sales_period.previous_revenue or 0)
                        )
                        / float(selected_sales_period.previous_revenue)
                        * 100,
                        1,
                    )
                    if float(selected_sales_period.previous_revenue or 0) > 0
                    else None
                ),
                "orders": int(selected_sales_period.orders or 0),
                "average_order_value": (
                    round(
                        float(selected_sales_period.revenue or 0)
                        / int(selected_sales_period.orders or 0),
                        2,
                    )
                    if int(selected_sales_period.orders or 0) > 0
                    else 0
                ),
            },
            "average_order_value_30d": (
                round(
                    float(sales_period.revenue_30d or 0)
                    / int(sales_period.orders_30d or 0),
                    2,
                )
                if int(sales_period.orders_30d or 0) > 0
                else 0
            ),
            "orders_30d": int(sales_period.orders_30d or 0),
            "daily_revenue": [
                {
                    "day": row.day.isoformat(),
                    "revenue": round(float(row.revenue or 0), 2),
                }
                for row in daily_revenue
            ],
            "by_category": [
                {
                    "category": row.category,
                    "lines": int(row.lines or 0),
                    "packs": round(float(row.packs or 0), 1),
                    "revenue": round(float(row.revenue or 0), 2),
                }
                for row in sales_category
            ],
        },
        "top_products": [
            {
                "id": row.id,
                "name": row.name,
                "packs": round(float(row.packs or 0), 1),
                "revenue": round(float(row.revenue or 0), 2),
                "stock": int(row.stock or 0),
            }
            for row in top_products
        ],
        "recent_activity": [
            {
                "id": f"{row.event_type}:{row.occurred_at.isoformat()}:{index}",
                "type": row.event_type,
                "title": {
                    "sale": "Sale completed",
                    "stock_updated": "Stock updated",
                    "patient_registered": "New patient registered",
                }[row.event_type],
                "description": row.description,
                "occurred_at": row.occurred_at.isoformat() + "Z",
                "amount": (
                    round(float(row.amount), 2) if row.amount is not None else None
                ),
            }
            for index, row in enumerate(recent_activity_rows)
        ],
        "revenue": {
            "month": round(float(sales_kpi.month_revenue or 0), 2),
        },
        "orders": {
            "month": int(order_kpi.month_orders or 0),
            "completed_month": int(order_kpi.month_completed_orders or 0),
        },
        "prescriptions": {
            "month": int(prescription_kpi.month_prescriptions or 0),
        },
        "reorder_attention": [
            {
                "id": row.id,
                "name": row.name,
                "available_packs": round(
                    float(row.available_units or 0) / float(row.units_per_pack or 1), 1
                ),
                "reorder_level": round(
                    float(row.reorder_level or 0) / float(row.units_per_pack or 1), 1
                ),
                "packs_30d": round(float(row.packs_30d or 0), 1),
                "days_on_hand": (
                    round(
                        (
                            float(row.available_units or 0)
                            / float(row.units_per_pack or 1)
                        )
                        / (float(row.packs_30d or 0) / 30.0),
                        1,
                    )
                    if row.packs_30d
                    else None
                ),
                "stock_value": round(float(row.stock_value or 0), 2),
            }
            for row in (await session.execute(reorder_attention_query)).all()
        ],
        "attention": {
            "stockout_items": int(stockout_items or 0),
            "near_expiry_value": round(float(attention.near_expiry_value or 0), 2),
            "slow_moving_items": int(slow_moving_summary.item_count or 0),
            "slow_moving_stock_value": round(
                float(slow_moving_summary.stock_value or 0), 2
            ),
            # Details are intentionally capped; headline count/value cover all matches.
            "slow_moving": [
                {
                    "id": row.id,
                    "name": row.name,
                    "packs_90d": round(float(row.recent_packs or 0), 1),
                    "stock": int(row.stock or 0),
                    "stock_value": round(float(row.stock_value or 0), 2),
                }
                for row in slow_moving
            ],
        },
        "inventory": {
            "retail_value": round(float(inventory_kpi.retail_value or 0), 2),
            "items": int(inventory_kpi.items or 0),
            "tracked_skus": int(inventory_kpi.tracked_skus or 0),
            "low_stock": int(low_stock_count or 0),
            "stock_health_pct": (
                round(
                    max(
                        0.0,
                        (
                            int(inventory_kpi.tracked_skus or 0)
                            - int(low_stock_count or 0)
                        )
                        / int(inventory_kpi.tracked_skus)
                        * 100,
                    ),
                    1,
                )
                if int(inventory_kpi.tracked_skus or 0) > 0
                else None
            ),
            "expiry_health_pct": (
                round(
                    max(
                        0.0,
                        (
                            int(expiry.tracked or 0)
                            - int(expiry.expired or 0)
                            - int(expiry.critical or 0)
                            - int(expiry.warning or 0)
                        )
                        / int(expiry.tracked)
                        * 100,
                    ),
                    1,
                )
                if int(expiry.tracked or 0) > 0
                else None
            ),
            "days_on_hand": days_on_hand,
            "demand_30d_packs": round(float(demand_30d), 1),
            "expired_value": round(float(expired_value), 2),
            "expiry_tracked": int(expiry.tracked or 0),
            "missing_expiry": int(expiry.missing_expiry or 0),
            "expired": int(expiry.expired or 0),
            "critical_expiry": int(expiry.critical or 0),
            "warning_expiry": int(expiry.warning or 0),
            "extended_expiry": int(expiry.extended_warning or 0),
            "expiry_red": int((expiry.expired or 0) + (expiry.critical or 0)),
            # The UI has exactly three mutually exclusive buckets:
            # red = expired/<=3 months, yellow = >3-12 months,
            # green = >12 months.
            "expiry_yellow": int(expiry.warning or 0),
            "expiry_green": int(expiry.extended_warning or 0),
        },
    }
