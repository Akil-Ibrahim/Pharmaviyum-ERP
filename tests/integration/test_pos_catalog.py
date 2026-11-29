"""Tests for catalogue-first pharmacy POS product browsing."""

from __future__ import annotations

from datetime import datetime, timedelta

import pytest

from src.pharmaviyum.models.inventory import Inventory
from src.pharmaviyum.models.pharmacy import Pharmacy
from src.pharmaviyum.models.product import Product


@pytest.mark.integration
async def test_pos_catalog_without_search_term_returns_pharmacy_sellable_stock(
    authenticated_client, test_db
):
    pharmacy = Pharmacy(name="POS Catalogue Test Pharmacy", code="POS-CATALOG")
    product = Product(
        name="Amoxicillin 500 mg",
        sku="POS-CATALOG-AMOX-500",
        dosage_strength="500 mg",
        dosage_form="Capsule",
        manufacturer="Example Pharma",
        inn_name="Amoxicillin",
        price=8.25,
        stock=0,
        is_active=True,
    )
    test_db.add_all([pharmacy, product])
    await test_db.flush()
    test_db.add(
        Inventory(
            product_id=product.id,
            pharmacy_id=pharmacy.id,
            quantity=12,
            reserved_quantity=2,
            lot_number="CATALOG-LOT-01",
            expires_at=datetime.utcnow() + timedelta(days=180),
        )
    )
    await test_db.flush()

    response = await authenticated_client.get(
        "/api/v1/pos/products/search",
        params={"pharmacy_id": pharmacy.id, "limit": 60},
    )

    assert response.status_code == 200, response.text
    items = response.json()
    assert len(items) == 1
    assert items[0]["id"] == product.id
    assert items[0]["name"] == "Amoxicillin 500 mg"
    assert items[0]["dosage_form"] == "Capsule"
    assert items[0]["stock"] == 10


@pytest.mark.integration
async def test_pos_catalog_search_accepts_single_character_query(
    authenticated_client, test_db
):
    pharmacy = Pharmacy(name="POS Short Search Pharmacy", code="POS-SHORT-SEARCH")
    product = Product(
        name="Metformin 500 mg",
        sku="POS-SHORT-MET-500",
        price=5.00,
        stock=0,
        is_active=True,
    )
    test_db.add_all([pharmacy, product])
    await test_db.flush()
    test_db.add(
        Inventory(
            product_id=product.id,
            pharmacy_id=pharmacy.id,
            quantity=4,
            reserved_quantity=0,
            lot_number="SHORT-SEARCH-LOT",
            expires_at=datetime.utcnow() + timedelta(days=90),
        )
    )
    await test_db.flush()

    response = await authenticated_client.get(
        "/api/v1/pos/products/search",
        params={"q": "M", "pharmacy_id": pharmacy.id},
    )

    assert response.status_code == 200, response.text
    assert [item["id"] for item in response.json()] == [product.id]
