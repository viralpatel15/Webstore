"""Admin endpoints for triggering and downloading reports."""
from __future__ import annotations

import io
import logging
from datetime import datetime
from typing import Optional

from fastapi import APIRouter, Depends, Query
from fastapi.responses import StreamingResponse
from pydantic import BaseModel, EmailStr
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, and_

from app.core.database import get_db
from app.api.deps import require_admin_or_sales
from app.models.user import User

router = APIRouter(prefix="/reports", tags=["reports"])
logger = logging.getLogger(__name__)


class ReportRequest(BaseModel):
    start_date: str   # YYYY-MM-DD
    end_date: str     # YYYY-MM-DD
    email: EmailStr   # recipient


@router.post("/sales/email", status_code=202)
async def request_sales_report(
    payload: ReportRequest,
    _: User = Depends(require_admin_or_sales),
):
    """
    Queue an Excel sales report to be generated and emailed.
    Returns immediately (202 Accepted); email arrives once Celery finishes.
    """
    from app.workers.reports import generate_sales_report
    try:
        generate_sales_report.delay(payload.start_date, payload.end_date, payload.email)
        return {"queued": True, "message": f"Report will be emailed to {payload.email}"}
    except Exception:
        logger.warning("Celery not available — running report synchronously")
        # Fallback: run inline so admin always gets a response
        generate_sales_report(payload.start_date, payload.end_date, payload.email)
        return {"queued": False, "message": f"Report emailed to {payload.email} (inline)"}


@router.get("/sales/download")
async def download_sales_report(
    start_date: str = Query(..., description="YYYY-MM-DD"),
    end_date: str = Query(..., description="YYYY-MM-DD"),
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_admin_or_sales),
):
    """
    Generate and immediately stream an Excel report as a file download.
    No Celery required — runs synchronously in the request.
    """
    try:
        import openpyxl
        from openpyxl.styles import Font, PatternFill, Alignment, Border, Side
        from openpyxl.utils import get_column_letter
    except ImportError:
        from fastapi import HTTPException
        raise HTTPException(500, "openpyxl not installed")

    from app.models.order import Order
    from app.models.quotation import Quotation
    from app.utils.company import get_company_dict

    co = await get_company_dict(db)
    start_dt = datetime.strptime(start_date, "%Y-%m-%d")
    end_dt = datetime.strptime(end_date, "%Y-%m-%d").replace(hour=23, minute=59, second=59)

    orders_result = await db.execute(
        select(Order, User.full_name.label("cname"))
        .join(User, User.id == Order.customer_id)
        .where(and_(Order.created_at >= start_dt, Order.created_at <= end_dt))
        .order_by(Order.created_at.desc())
    )
    orders = orders_result.all()

    q_result = await db.execute(
        select(Quotation, User.full_name.label("cname"))
        .join(User, User.id == Quotation.customer_id)
        .where(and_(
            Quotation.created_at >= start_dt,
            Quotation.created_at <= end_dt,
            Quotation.is_latest == True,
        ))
        .order_by(Quotation.created_at.desc())
    )
    quotations = q_result.all()

    PRIMARY = "1E3A5F"
    ACCENT  = "C8960C"
    LIGHT   = "F5F7FA"

    def _h(cell):
        cell.font = Font(bold=True, color="FFFFFF", size=10)
        cell.fill = PatternFill("solid", fgColor=PRIMARY)
        cell.alignment = Alignment(horizontal="center", vertical="center", wrap_text=True)
        s = Side(border_style="thin", color="D1D5DB")
        cell.border = Border(left=s, right=s, top=s, bottom=s)

    def _d(cell, ri, currency=False):
        cell.fill = PatternFill("solid", fgColor=LIGHT if ri % 2 == 0 else "FFFFFF")
        cell.font = Font(size=9)
        s = Side(border_style="thin", color="E5E7EB")
        cell.border = Border(left=s, right=s, top=s, bottom=s)
        if currency:
            cell.number_format = '#,##0.00'

    wb = openpyxl.Workbook()

    # Orders sheet
    ws = wb.active
    ws.title = "Orders"
    headers = ["Order #", "Date", "Customer", "Status", "Items", "Subtotal", "Tax", "Grand Total", "Tracking"]
    ws.row_dimensions[1].height = 22
    ws.merge_cells(start_row=1, start_column=1, end_row=1, end_column=len(headers))
    c = ws.cell(1, 1, f"{co.get('name','')} — Sales Report {start_date} to {end_date}")
    c.font = Font(bold=True, size=13, color=PRIMARY)
    c.alignment = Alignment(horizontal="center")
    ws.row_dimensions[2].height = 28
    for ci, h in enumerate(headers, 1):
        _h(ws.cell(2, ci, h))

    order_total = 0.0
    for ri, (order, cname) in enumerate(orders, 3):
        vals = [
            order.order_number, order.created_at.strftime("%d %b %Y") if order.created_at else "",
            cname or "", order.status.value if order.status else "",
            len(order.items) if order.items else 0,
            float(order.subtotal or 0), float(order.tax_total or 0), float(order.grand_total or 0),
            order.tracking_number or "",
        ]
        for ci, v in enumerate(vals, 1):
            _d(ws.cell(ri, ci, v), ri, currency=ci in (6, 7, 8))
        order_total += float(order.grand_total or 0)

    for ci in range(1, len(headers) + 1):
        c = ws.cell(len(orders) + 3, ci)
        c.font = Font(bold=True, color="FFFFFF")
        c.fill = PatternFill("solid", fgColor=PRIMARY)
    ws.cell(len(orders) + 3, 1, "TOTAL")
    tc = ws.cell(len(orders) + 3, 8, order_total)
    tc.number_format = '#,##0.00'

    for i, w in enumerate([15, 13, 22, 14, 8, 14, 12, 16, 16], 1):
        ws.column_dimensions[get_column_letter(i)].width = w
    ws.freeze_panes = "A3"

    # Quotations sheet
    ws2 = wb.create_sheet("Quotations")
    q_headers = ["Reference", "Date", "Customer", "Category", "Status", "Discount %", "Grand Total", "Valid Till"]
    ws2.merge_cells(start_row=1, start_column=1, end_row=1, end_column=len(q_headers))
    c = ws2.cell(1, 1, f"{co.get('name','')} — Quotations {start_date} to {end_date}")
    c.font = Font(bold=True, size=13, color=PRIMARY)
    c.alignment = Alignment(horizontal="center")
    for ci, h in enumerate(q_headers, 1):
        _h(ws2.cell(2, ci, h))

    for ri, (q, cname) in enumerate(quotations, 3):
        vals = [
            q.reference or q.quotation_number,
            q.created_at.strftime("%d %b %Y") if q.created_at else "",
            cname or "", q.customer_category or "",
            q.status.value if q.status else "",
            float(q.effective_discount_percent or 0),
            float(q.grand_total or 0),
            q.valid_till.strftime("%d %b %Y") if q.valid_till else "",
        ]
        for ci, v in enumerate(vals, 1):
            _d(ws2.cell(ri, ci, v), ri, currency=ci == 7)

    for i, w in enumerate([18, 13, 22, 14, 16, 12, 18, 13], 1):
        ws2.column_dimensions[get_column_letter(i)].width = w
    ws2.freeze_panes = "A3"

    buf = io.BytesIO()
    wb.save(buf)
    buf.seek(0)

    filename = f"sales_report_{start_date}_{end_date}.xlsx"
    return StreamingResponse(
        buf,
        media_type="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        headers={"Content-Disposition": f'attachment; filename="{filename}"'},
    )
