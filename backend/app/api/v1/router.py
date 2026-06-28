from fastapi import APIRouter
from app.api.v1.endpoints import (
    auth, products, orders, inquiries, services, admin, cms,
    quotations, portal, followups, analytics, settings, invoices, roles, reports,
)

api_router = APIRouter()
api_router.include_router(auth.router)
api_router.include_router(products.router)
api_router.include_router(orders.router)
api_router.include_router(inquiries.router)
api_router.include_router(services.router)
api_router.include_router(admin.router)
api_router.include_router(cms.router)
api_router.include_router(quotations.router)
api_router.include_router(portal.router)
api_router.include_router(followups.router)
api_router.include_router(analytics.router)
api_router.include_router(settings.router)
api_router.include_router(invoices.router)
api_router.include_router(roles.router)
api_router.include_router(reports.router)
