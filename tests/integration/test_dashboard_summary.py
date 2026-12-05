"""PostgreSQL-backed HTTP contract tests for the operational Dashboard."""

import pytest
from httpx import AsyncClient

from src.pharmaviyum.core.oauth2 import create_access_token
from src.pharmaviyum.models.pharmacy import Pharmacy
from src.pharmaviyum.models.pharmacy_membership import PharmacyMembership
from src.pharmaviyum.models.user import User


@pytest.mark.integration
@pytest.mark.asyncio
async def test_authenticated_dashboard_summary_executes_against_postgres(
    authenticated_client: AsyncClient,
):
    """Exercise the superuser HTTP route, SQL execution and response serialization."""
    response = await authenticated_client.get("/api/v1/dashboard/summary")

    assert response.status_code == 200, response.text
    payload = response.json()

    assert {
        "as_of",
        "timezone",
        "patients",
        "sales",
        "top_products",
        "revenue",
        "orders",
        "prescriptions",
        "reorder_attention",
        "recent_activity",
        "attention",
        "inventory",
    } <= payload.keys()
    assert payload["timezone"] == "UTC"
    assert payload["sales"]["daily_revenue"] == []
    assert payload["top_products"] == []
    assert payload["reorder_attention"] == []
    assert payload["recent_activity"] == []
    assert payload["sales"]["selected_period"]["days"] == 30
    assert payload["sales"]["selected_period"]["revenue"] == 0
    assert "patient_purchases" not in payload
    assert "patient_medications" not in payload


@pytest.mark.integration
@pytest.mark.asyncio
async def test_pharmacy_member_dashboard_summary_resolves_tenant_scope(
    client: AsyncClient,
    test_db,
    test_pharmacy,
):
    """Exercise multi-pharmacy context, explicit tenant selection and membership checks."""
    user = User(
        id=1,
        email="member@example.com",
        username="test-pharmacy-member",
        full_name="Test Pharmacy Member",
        hashed_password="not-used-in-tests",
        is_active=True,
        is_superuser=False,
    )
    test_pharmacy.timezone = "Europe/Kyiv"
    second_pharmacy = Pharmacy(
        name="Second Pharmacy",
        code="SECOND-DASHBOARD-TEST",
        timezone="UTC",
        is_active=True,
    )
    test_db.add_all([user, second_pharmacy])
    await test_db.flush()
    test_db.add_all(
        [
            PharmacyMembership(
                user_id=user.id,
                pharmacy_id=test_pharmacy.id,
                is_active=True,
            ),
            PharmacyMembership(
                user_id=user.id,
                pharmacy_id=second_pharmacy.id,
                is_active=True,
            ),
        ]
    )
    await test_db.flush()

    token = create_access_token(str(user.id))
    client.headers["Authorization"] = f"Bearer {token}"

    context_response = await client.get("/api/v1/dashboard/context")
    assert context_response.status_code == 200, context_response.text
    assert {
        (pharmacy["id"], pharmacy["name"])
        for pharmacy in context_response.json()["pharmacies"]
    } == {
        (test_pharmacy.id, test_pharmacy.name),
        (second_pharmacy.id, second_pharmacy.name),
    }

    response = await client.get(
        "/api/v1/dashboard/summary",
        params={"pharmacy_id": test_pharmacy.id},
    )

    assert response.status_code == 200, response.text
    payload = response.json()
    assert payload["timezone"] == "Europe/Kyiv"
    assert payload["sales"]["daily_revenue"] == []
    assert payload["top_products"] == []
    assert payload["reorder_attention"] == []

    unauthorized = await client.get(
        "/api/v1/dashboard/summary",
        params={"pharmacy_id": 999999},
    )
    assert unauthorized.status_code == 403


@pytest.mark.integration
@pytest.mark.asyncio
async def test_dashboard_summary_rejects_anonymous_requests(client: AsyncClient):
    """The Dashboard must not expose operational aggregates without a JWT."""
    response = await client.get("/api/v1/dashboard/summary")

    assert response.status_code == 401


@pytest.mark.integration
@pytest.mark.asyncio
async def test_dashboard_summary_accepts_supported_reporting_periods(
    authenticated_client: AsyncClient,
):
    """Selected chart periods are validated and reflected in the API response."""
    for days in (7, 30, 90, 365):
        response = await authenticated_client.get(
            "/api/v1/dashboard/summary", params={"period_days": days}
        )
        assert response.status_code == 200, response.text
        assert response.json()["sales"]["selected_period"]["days"] == days

    invalid = await authenticated_client.get(
        "/api/v1/dashboard/summary", params={"period_days": 14}
    )
    assert invalid.status_code == 422
