from fastapi import APIRouter, Depends
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, func, extract, case
from datetime import datetime, date
from typing import Optional
from pydantic import BaseModel

from app.core.database import get_db
from app.api.deps import require_admin_or_sales
from app.models.user import User
from app.models.quotation import Quotation, QuotationItem, QuotationStatus, CustomerCategory
from app.models.followup import FollowUp, FollowUpStatus

router = APIRouter(prefix="/analytics", tags=["analytics"])


# ── Pydantic response schemas ──────────────────────────────────────────────

class PipelineCard(BaseModel):
    created: int
    pending_approval: int
    approved: int
    sent: int
    accepted: int
    converted: int
    rejected: int
    expired: int

class ConversionStats(BaseModel):
    total_sent: int
    total_accepted: int
    total_converted: int
    acceptance_rate: float   # accepted / sent  (0–100)
    conversion_rate: float   # converted / sent (0–100)

class MonthlyPoint(BaseModel):
    month: str          # "2025-01"
    created: int
    accepted: int
    converted: int
    value: float        # sum of grand_total for created quotations

class TopProduct(BaseModel):
    product_name: str
    qty: float
    revenue: float

class TopSalesperson(BaseModel):
    user_id: int
    name: str
    quotations: int
    converted: int
    value: float

class DashboardOut(BaseModel):
    pipeline: PipelineCard
    conversion: ConversionStats
    monthly: list[MonthlyPoint]
    top_products: list[TopProduct]
    top_salespersons: list[TopSalesperson]
    pending_followups: int


# ── Helper ──────────────────────────────────────────────────────────────────

def _year_filter(year: Optional[int]):
    if year:
        return Quotation.created_at >= datetime(year, 1, 1), Quotation.created_at < datetime(year + 1, 1, 1)
    return ()


# ── Main dashboard endpoint ─────────────────────────────────────────────────

@router.get("", response_model=DashboardOut)
async def quotation_dashboard(
    year: Optional[int] = None,
    db: AsyncSession = Depends(get_db),
    _: User = Depends(require_admin_or_sales),
):
    year_filters = _year_filter(year)

    # Pipeline counts
    pipeline_q = await db.execute(
        select(Quotation.status, func.count().label("n"))
        .where(*year_filters, Quotation.is_latest == True)
        .group_by(Quotation.status)
    )
    pipeline_rows = {r.status: r.n for r in pipeline_q}

    pipeline = PipelineCard(
        created=sum(pipeline_rows.values()),
        pending_approval=pipeline_rows.get(QuotationStatus.pending_approval, 0),
        approved=pipeline_rows.get(QuotationStatus.approved, 0),
        sent=pipeline_rows.get(QuotationStatus.sent, 0)
             + pipeline_rows.get(QuotationStatus.viewed, 0)
             + pipeline_rows.get(QuotationStatus.negotiation, 0),
        accepted=pipeline_rows.get(QuotationStatus.accepted, 0),
        converted=pipeline_rows.get(QuotationStatus.converted, 0),
        rejected=pipeline_rows.get(QuotationStatus.rejected, 0),
        expired=pipeline_rows.get(QuotationStatus.expired, 0),
    )

    # Conversion stats
    total_sent = pipeline.sent + pipeline.accepted + pipeline.converted + pipeline.rejected
    conversion = ConversionStats(
        total_sent=total_sent,
        total_accepted=pipeline.accepted,
        total_converted=pipeline.converted,
        acceptance_rate=round(pipeline.accepted / total_sent * 100, 1) if total_sent else 0.0,
        conversion_rate=round(pipeline.converted / total_sent * 100, 1) if total_sent else 0.0,
    )

    # Monthly trend (last 12 months if no year filter)
    monthly_q = await db.execute(
        select(
            func.date_format(Quotation.created_at, "%Y-%m").label("month"),
            func.count().label("created"),
            func.sum(case((Quotation.status == QuotationStatus.accepted, 1), else_=0)).label("accepted"),
            func.sum(case((Quotation.status == QuotationStatus.converted, 1), else_=0)).label("converted"),
            func.coalesce(func.sum(Quotation.grand_total), 0).label("value"),
        )
        .where(*year_filters, Quotation.is_latest == True)
        .group_by("month")
        .order_by("month")
    )
    monthly = [
        MonthlyPoint(
            month=r.month,
            created=r.created,
            accepted=r.accepted or 0,
            converted=r.converted or 0,
            value=float(r.value or 0),
        )
        for r in monthly_q
    ]

    # Top products by revenue
    prod_q = await db.execute(
        select(
            QuotationItem.product_name,
            func.sum(QuotationItem.quantity).label("qty"),
            func.sum(QuotationItem.line_total).label("revenue"),
        )
        .join(Quotation, Quotation.id == QuotationItem.quotation_id)
        .where(*year_filters, Quotation.is_latest == True)
        .group_by(QuotationItem.product_name)
        .order_by(func.sum(QuotationItem.line_total).desc())
        .limit(10)
    )
    top_products = [
        TopProduct(
            product_name=r.product_name,
            qty=float(r.qty or 0),
            revenue=float(r.revenue or 0),
        )
        for r in prod_q
    ]

    # Top salespersons
    sales_q = await db.execute(
        select(
            Quotation.sales_person_id,
            User.full_name.label("name"),
            func.count().label("quotations"),
            func.sum(case((Quotation.status == QuotationStatus.converted, 1), else_=0)).label("converted"),
            func.coalesce(func.sum(Quotation.grand_total), 0).label("value"),
        )
        .join(User, User.id == Quotation.sales_person_id)
        .where(*year_filters, Quotation.is_latest == True)
        .group_by(Quotation.sales_person_id, User.full_name)
        .order_by(func.sum(Quotation.grand_total).desc())
        .limit(10)
    )
    top_salespersons = [
        TopSalesperson(
            user_id=r.sales_person_id,
            name=r.name,
            quotations=r.quotations,
            converted=r.converted or 0,
            value=float(r.value or 0),
        )
        for r in sales_q
    ]

    # Pending follow-ups count
    fu_q = await db.execute(
        select(func.count())
        .where(FollowUp.status == FollowUpStatus.pending)
    )
    pending_followups = fu_q.scalar_one()

    return DashboardOut(
        pipeline=pipeline,
        conversion=conversion,
        monthly=monthly,
        top_products=top_products,
        top_salespersons=top_salespersons,
        pending_followups=pending_followups,
    )
