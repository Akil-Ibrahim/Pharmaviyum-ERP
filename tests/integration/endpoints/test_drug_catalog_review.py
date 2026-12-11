"""PostgreSQL-backed integration tests for Drug Catalog source review endpoints."""

from datetime import datetime, timezone
from itertools import count

import pytest
from httpx import AsyncClient
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from src.pharmaviyum.models.drug_catalog import (
    DrugCatalogSourceRecord,
    DrugReference,
    MedicinalProduct,
)
from src.pharmaviyum.models.product import Product

pytestmark = pytest.mark.integration
_source_ids = count(1)


async def create_source_record(
    db: AsyncSession,
    *,
    review_status: str = "pending_review",
) -> DrugCatalogSourceRecord:
    record = DrugCatalogSourceRecord(
        source_name="test-source",
        source_record_id=f"source-{next(_source_ids)}",
        source_version="2026-01",
        extracted_at=datetime.now(timezone.utc).replace(tzinfo=None),
        normalized_payload={"inn": "paracetamol"},
        review_status=review_status,
    )
    db.add(record)
    await db.flush()
    return record


@pytest.mark.parametrize(
    ("product_type", "expected_kinds"),
    [
        ("branded", {"branded", "ema-branded"}),
        ("reference", {"reference"}),
        ("generic", {"generic"}),
    ],
)
async def test_search_filters_staged_sources_by_product_type(
    product_type: str,
    expected_kinds: set[str],
    authenticated_client: AsyncClient,
    test_db: AsyncSession,
):
    records = [
        (
            "branded",
            "rxnorm",
            {
                "ingredient_name": "paracetamol",
                "brand_name": "Panadol",
                "tty": "SBD",
            },
        ),
        (
            "ema-branded",
            "ema",
            {
                "ingredient_name": "paracetamol",
                "product_name": "Panadol EMA",
                "tty": "SBD",
            },
        ),
        (
            "reference",
            "rxnorm",
            {
                "ingredient_name": "paracetamol",
                "brand_name": "Paracetamol reference",
                "tty": "SCD",
            },
        ),
        (
            "generic",
            "rxnorm",
            {
                "ingredient_name": "paracetamol",
                "tty": "SCD",
            },
        ),
    ]
    expected_ids = set()
    for kind, source_name, normalized_payload in records:
        record = DrugCatalogSourceRecord(
            source_name=source_name,
            source_record_id=f"product-type-{kind}-{next(_source_ids)}",
            source_version="2026-01",
            extracted_at=datetime.now(timezone.utc).replace(tzinfo=None),
            normalized_payload=normalized_payload,
            review_status="pending_review",
        )
        test_db.add(record)
        if kind in expected_kinds:
            expected_ids.add(record.source_record_id)
    await test_db.flush()

    response = await authenticated_client.get(
        "/drug-catalog/search",
        params={"q": "paracetamol", "product_type": product_type, "limit": 20},
    )

    assert response.status_code == 200, response.text
    assert {item["source_record_id"] for item in response.json()} == expected_ids


@pytest.mark.parametrize("country_query", ["Canada", "CA"])
async def test_search_country_aliases_match_approved_and_staged_records(
    country_query: str,
    authenticated_client: AsyncClient,
    test_db: AsyncSession,
):
    reference = DrugReference(inn_name="paracetamol")
    test_db.add(reference)
    await test_db.flush()
    approved_product = MedicinalProduct(
        drug_reference_id=reference.id,
        brand_name="Canada approved example",
        authorization_country="CA",
    )
    test_db.add(approved_product)

    records = [
        ("Canada", f"country-canada-{next(_source_ids)}"),
        ("CA", f"country-ca-{next(_source_ids)}"),
        ("Germany", f"country-germany-{next(_source_ids)}"),
    ]
    for country, source_record_id in records:
        test_db.add(
            DrugCatalogSourceRecord(
                source_name="test-source",
                source_record_id=source_record_id,
                source_version="2026-01",
                extracted_at=datetime.now(timezone.utc).replace(tzinfo=None),
                normalized_payload={
                    "ingredient_name": "paracetamol",
                    "country": country,
                },
                review_status="pending_review",
            )
        )
    await test_db.flush()

    response = await authenticated_client.get(
        "/drug-catalog/search",
        params={"q": "paracetamol", "country": country_query, "limit": 20},
    )

    assert response.status_code == 200, response.text
    results = response.json()
    assert {
        item["source_record_id"]
        for item in results
        if item.get("source_record_id")
    } == {records[0][1], records[1][1]}
    assert any(
        item.get("medicinal_product_id") == approved_product.id for item in results
    )


class TestDrugCatalogSourceReviewAuthorization:
    async def test_sources_require_superuser(self, client: AsyncClient):
        response = await client.get("/api/v1/drug-catalog/sources")
        assert response.status_code == 401


class TestDrugCatalogSourceReviewEndpoints:
    async def test_get_matches_returns_404_for_missing_source(
        self, authenticated_client: AsyncClient
    ):
        response = await authenticated_client.get(
            "/api/v1/drug-catalog/sources/999999/matches"
        )
        assert response.status_code == 404

    async def test_get_matches_rejects_already_reviewed_source(
        self,
        authenticated_client: AsyncClient,
        test_db: AsyncSession,
    ):
        record = await create_source_record(test_db, review_status="approved")

        response = await authenticated_client.get(
            f"/api/v1/drug-catalog/sources/{record.id}/matches"
        )

        assert response.status_code == 409

    @pytest.mark.parametrize(
        "normalized_payload",
        [
            {
                "ingredient_name": "ibuprofen",
                "brand_name": "Teva",
                "manufacturer": "Teva Pharmaceutical Industries",
                "country": "Germany",
            },
            {
                "ingredient_name": "ibuprofen",
                "brand_name": "ExampleMed",
                "manufacturer": "Example Pharma",
                "country": "Israel",
            },
            {
                "ingredient_name": "ibuprofen",
                "brand_name": "ExampleMed",
                "manufacturer": "Example Pharma",
                "country": "Germany",
                "manufacturer_country": "IL",
            },
        ],
    )
    async def test_reference_sources_keep_origin_metadata_without_exclusion(
        self,
        normalized_payload: dict,
        authenticated_client: AsyncClient,
        test_db: AsyncSession,
    ):
        record = DrugCatalogSourceRecord(
            source_name="test-source",
            source_record_id=f"origin-metadata-{next(_source_ids)}",
            source_version="2026-01",
            extracted_at=datetime.now(timezone.utc).replace(tzinfo=None),
            normalized_payload=normalized_payload,
            review_status="pending_review",
        )
        test_db.add(record)
        await test_db.flush()

        listed = await authenticated_client.get("/api/v1/drug-catalog/sources")
        assert listed.status_code == 200, listed.text
        assert record.id in {item["id"] for item in listed.json()}

        matches = await authenticated_client.get(
            f"/api/v1/drug-catalog/sources/{record.id}/matches"
        )
        assert matches.status_code == 200, matches.text

        reviewed = await authenticated_client.patch(
            f"/api/v1/drug-catalog/sources/{record.id}/review",
            json={"review_status": "rejected"},
        )
        assert reviewed.status_code == 200, reviewed.text
        assert reviewed.json()["review_status"] == "rejected"

    async def test_invalid_approval_payload_returns_422(
        self,
        authenticated_client: AsyncClient,
        test_db: AsyncSession,
    ):
        record = await create_source_record(test_db)

        response = await authenticated_client.patch(
            f"/api/v1/drug-catalog/sources/{record.id}/review",
            json={"review_status": "approved"},
        )

        assert response.status_code == 422
        error_details = response.json()["error"]["details"]
        assert error_details
        assert "input" not in error_details[0]
        assert record.review_status == "pending_review"

    async def test_review_approves_existing_reference_and_prevents_second_review(
        self,
        authenticated_client: AsyncClient,
        test_db: AsyncSession,
    ):
        reference = DrugReference(inn_name="Paracetamol", atc_code="N02BE01")
        test_db.add(reference)
        await test_db.flush()
        record = await create_source_record(test_db)

        response = await authenticated_client.patch(
            f"/api/v1/drug-catalog/sources/{record.id}/review",
            json={
                "review_status": "approved",
                "matched_drug_reference_id": reference.id,
                "match_confidence": "0.95",
                "review_notes": "Verified against the reference record.",
            },
        )

        assert response.status_code == 200
        data = response.json()
        assert data["review_status"] == "approved"
        assert data["matched_drug_reference_id"] == reference.id
        assert data["matched_medicinal_product_id"] is None
        assert data["reviewed_by_user_id"] == 1
        assert data["reviewed_at"] is not None

        repeated = await authenticated_client.patch(
            f"/api/v1/drug-catalog/sources/{record.id}/review",
            json={
                "review_status": "rejected",
                "review_notes": "A second decision must not overwrite the first.",
            },
        )
        assert repeated.status_code == 409

    async def test_review_rejects_nonexistent_match_target(
        self,
        authenticated_client: AsyncClient,
        test_db: AsyncSession,
    ):
        record = await create_source_record(test_db)

        response = await authenticated_client.patch(
            f"/api/v1/drug-catalog/sources/{record.id}/review",
            json={
                "review_status": "approved",
                "matched_medicinal_product_id": 999999,
            },
        )

        assert response.status_code == 404
        assert record.review_status == "pending_review"

    async def test_review_can_reject_without_a_match_target(
        self,
        authenticated_client: AsyncClient,
        test_db: AsyncSession,
    ):
        record = await create_source_record(test_db)

        response = await authenticated_client.patch(
            f"/api/v1/drug-catalog/sources/{record.id}/review",
            json={
                "review_status": "rejected",
                "review_notes": "Insufficient source provenance.",
            },
        )

        assert response.status_code == 200
        data = response.json()
        assert data["review_status"] == "rejected"
        assert data["matched_drug_reference_id"] is None
        assert data["matched_medicinal_product_id"] is None


class TestDrugCatalogSourcePromotion:
    async def test_approval_can_create_global_reference_without_local_stock(
        self,
        authenticated_client: AsyncClient,
        test_db: AsyncSession,
    ):
        record = DrugCatalogSourceRecord(
            source_name="test-source",
            source_record_id=f"new-product-{next(_source_ids)}",
            source_version="2026-01",
            extracted_at=datetime.now(timezone.utc).replace(tzinfo=None),
            normalized_payload={
                "ingredient_name": "Ibuprofen",
                "brand_name": "Example Brand",
                "strength": "200 mg",
                "dosage_form": "Tablet",
                "route": "Oral",
                "manufacturer": "Example Pharma",
                "country": "Canada",
                "regulatory_id": "DIN-TEST-001",
            },
            review_status="pending_review",
        )
        test_db.add(record)
        await test_db.flush()

        response = await authenticated_client.patch(
            f"/api/v1/drug-catalog/sources/{record.id}/review",
            json={
                "review_status": "approved",
                "create_new": True,
                "match_confidence": "1.0000",
                "review_notes": "Manually verified against the source record.",
            },
        )

        assert response.status_code == 200, response.text
        result = response.json()
        assert result["review_status"] == "approved"
        assert result["matched_drug_reference_id"] is None
        assert result["matched_medicinal_product_id"] is not None

        medicinal_product = await test_db.get(
            MedicinalProduct, result["matched_medicinal_product_id"]
        )
        assert medicinal_product is not None
        assert medicinal_product.brand_name == "Example Brand"
        assert medicinal_product.strength == "200 mg"
        assert medicinal_product.authorization_country == "Canada"
        reference = await test_db.get(
            DrugReference, medicinal_product.drug_reference_id
        )
        assert reference is not None and reference.inn_name == "Ibuprofen"
        assert await test_db.scalar(select(Product)) is None

    async def test_create_new_review_cannot_promote_the_same_source_twice(
        self,
        authenticated_client: AsyncClient,
        test_db: AsyncSession,
    ):
        record = DrugCatalogSourceRecord(
            source_name="test-source",
            source_record_id=f"idempotent-product-{next(_source_ids)}",
            source_version="2026-01",
            extracted_at=datetime.now(timezone.utc).replace(tzinfo=None),
            normalized_payload={
                "ingredient_name": "Naproxen",
                "brand_name": "Example Naproxen",
                "strength": "250 mg",
                "dosage_form": "Tablet",
                "country": "Canada",
                "regulatory_id": "DIN-IDEMPOTENT-001",
            },
            review_status="pending_review",
        )
        test_db.add(record)
        await test_db.flush()

        payload = {
            "review_status": "approved",
            "create_new": True,
            "match_confidence": "1.0000",
            "review_notes": "Verified against the source record.",
        }
        first_response = await authenticated_client.patch(
            f"/api/v1/drug-catalog/sources/{record.id}/review",
            json=payload,
        )

        assert first_response.status_code == 200, first_response.text
        medicinal_product_id = first_response.json()["matched_medicinal_product_id"]
        assert medicinal_product_id is not None

        repeated_response = await authenticated_client.patch(
            f"/api/v1/drug-catalog/sources/{record.id}/review",
            json=payload,
        )

        assert repeated_response.status_code == 409
        products = (
            (
                await test_db.execute(
                    select(MedicinalProduct).where(
                        MedicinalProduct.id == medicinal_product_id
                    )
                )
            )
            .scalars()
            .all()
        )
        assert len(products) == 1
        assert await test_db.scalar(select(Product)) is None

    @pytest.mark.parametrize(
        "normalized_payload",
        [
            {
                "ingredient_name": "ibuprofen",
                "brand_name": "Teva",
                "manufacturer": "Teva Pharmaceutical Industries",
                "country": "Germany",
            },
            {
                "ingredient_name": "ibuprofen",
                "brand_name": "ExampleMed",
                "manufacturer": "Example Pharma",
                "country": "Israel",
            },
            {
                "ingredient_name": "ibuprofen",
                "brand_name": "ExampleMed",
                "manufacturer": "Example Pharma",
                "country": "Germany",
                "manufacturer_country": "IL",
            },
        ],
    )
    async def test_reference_catalog_can_promote_teva_and_israeli_origin_records(
        self,
        normalized_payload: dict,
        authenticated_client: AsyncClient,
        test_db: AsyncSession,
    ):
        record = DrugCatalogSourceRecord(
            source_name="test-source",
            source_record_id=f"origin-promotion-{next(_source_ids)}",
            source_version="2026-01",
            extracted_at=datetime.now(timezone.utc).replace(tzinfo=None),
            normalized_payload=normalized_payload,
            review_status="pending_review",
        )
        test_db.add(record)
        await test_db.flush()

        response = await authenticated_client.patch(
            f"/api/v1/drug-catalog/sources/{record.id}/review",
            json={
                "review_status": "approved",
                "create_new": True,
                "match_confidence": "1.0000",
            },
        )

        assert response.status_code == 200, response.text
        result = response.json()
        assert result["review_status"] == "approved"
        assert result["matched_medicinal_product_id"] is not None
        medicinal_product = await test_db.get(
            MedicinalProduct, result["matched_medicinal_product_id"]
        )
        assert medicinal_product is not None
        assert medicinal_product.brand_name == normalized_payload["brand_name"]
        assert medicinal_product.manufacturer == normalized_payload["manufacturer"]
        assert await test_db.scalar(select(Product)) is None
