"""API v1 Router Aggregation."""

from fastapi import APIRouter

from src.pharmaviyum.modules.auth.routes.essentys import (
    router as essentys_auth_router,
)
from src.pharmaviyum.modules.auth.routes.login import router as modular_auth_router

from .ai import router as ai_router
from .auth import router as auth_router
from .dashboard import router as dashboard_router
from .drug_catalog import review_router as drug_catalog_review_router
from .drug_catalog import router as drug_catalog_router
from .endpoints import patients_router
from .ingestion import router as ingestion_router
from .medical_devices import router as medical_devices_router
from .monitoring import router as monitoring_router
from .orders import router as orders_router
from .patient_purchases import router as patient_purchases_router
from .pharmacy_entities import router as pharmacy_entities_router
from .pos import router as pos_router
from .products import router as products_router
from .sync import router as sync_router
from .users import router as users_router

api_v1_router = APIRouter()

api_v1_router.include_router(ai_router)
api_v1_router.include_router(auth_router)
api_v1_router.include_router(modular_auth_router, prefix="/api/v1")
api_v1_router.include_router(essentys_auth_router, prefix="/api/v1")
api_v1_router.include_router(drug_catalog_router)
api_v1_router.include_router(drug_catalog_review_router)
api_v1_router.include_router(dashboard_router)
api_v1_router.include_router(ingestion_router)
api_v1_router.include_router(monitoring_router)
api_v1_router.include_router(medical_devices_router)
api_v1_router.include_router(orders_router)
api_v1_router.include_router(patients_router)
# Keep the legacy root path available while exposing the canonical API v1 path.
api_v1_router.include_router(patient_purchases_router)
api_v1_router.include_router(patient_purchases_router, prefix="/api/v1")
api_v1_router.include_router(pos_router)
api_v1_router.include_router(sync_router)
api_v1_router.include_router(pharmacy_entities_router)
api_v1_router.include_router(products_router)
api_v1_router.include_router(users_router)

__all__ = ["api_v1_router"]
