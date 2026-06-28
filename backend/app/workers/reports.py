"""Background tasks for Excel report generation and emailing."""
from __future__ import annotations

import io
import logging
from datetime import datetime

from app.workers.celery_app import celery_app
from app.core.config import settings

logger = logging.getLogger(__name__)


def _get_sync_db():
    """Return a synchronous SQLAlchemy session for use inside Celery workers."""
    from sqlalchemy import create_engine
    from sqlalchemy.orm import sessionmaker

    # Convert async URL (mysql+aiomysql://...) to sync (mysql+pymysql://...)
    sync_url = settings.DATABASE_URL.replace("mysql+aiomysql://", "mysql+pymysql://")
    engine = create_engine(sync_url, pool_pre_ping=True)
    Session = sessionmaker(bind=engine)
    return Session()


def _send_report_email(to: str, subject: str, body: str, data: bytes, filename: str):
    if not settings.SMTP_USER:
        logger.warning("SMTP not configured — skipping report email to %s", to)
        return

    import smtplib
    from email.mime.multipart import MIMEMultipart
    from email.mime.text import MIMEText
    from email.mime.application import MIMEApplication

    msg = MIMEMultipart()
    msg["From"] = settings.EMAIL_FROM
    msg["To"] = to
    msg["Subject"] = subject
    msg.attach(MIMEText(body, "plain"))
    part = MIMEApplication(data, Name=filename)
    part["Content-Disposition"] = f'attachment; filename="{filename}"'
    msg.attach(part)

    with smtplib.SMTP(settings.SMTP_HOST, settings.SMTP_PORT) as server:
        server.starttls()
        server.login(settings.SMTP_USER, settings.SMTP_PASSWORD)
        server.send_message(msg)
    logger.info("Report emailed to %s (%s)", to, filename)


@celery_app.task(name="generate_sales_report", bind=True, max_retries=2)
def generate_sales_report(self, start_date: str, end_date: str, email: str):
    """
    Generate an Excel sales report (orders + quotations) for a date range
    and email it to the requested address.
    """
    try:
        import openpyxl
        from openpyxl.styles import Font, PatternFill, Alignment, Border, Side
        from openpyxl.utils import get_column_letter
        from sqlalchemy import select, and_
    except ImportError as e:
        logger.error("Missing dependency for report generation: %s", e)
        return

    logger.info("Generating sales report %s → %s for %s", start_date, end_date, email)
    db = _get_sync_db()
    try:
        from app.models.order import Order
        from app.models.quotation import Quotation
        from app.models.user import User
        from app.utils.company import get_company_dict_sync

        co = get_company_dict_sync(db)
        start_dt = datetime.strptime(start_date, "%Y-%m-%d")
        end_dt = datetime.strptime(end_date, "%Y-%m-%d").replace(hour=23, minute=59, second=59)

        orders = db.execute(
            select(Order, User.full_name.label("customer_name"))
            .join(User, User.id == Order.customer_id)
            .where(and_(Order.created_at >= start_dt, Order.created_at <= end_dt))
            .order_by(Order.created_at.desc())
        ).all()

        quotations = db.execute(
            select(Quotation, User.full_name.label("customer_name"))
            .join(User, User.id == Quotation.customer_id)
            .where(and_(
                Quotation.created_at >= start_dt,
                Quotation.created_at <= end_dt,
                Quotation.is_latest == True,
            ))
            .order_by(Quotation.created_at.desc())
        ).all()

        PRIMARY   = "1E3A5F"
        ACCENT    = "C8960C"
        LIGHT_BG  = "F5F7FA"

        def _header(cell):
            cell.font = Font(bold=True, color="FFFFFF", size=10)
            cell.fill = PatternFill("solid", fgColor=PRIMARY)
            cell.alignment = Alignment(horizontal="center", vertical="center", wrap_text=True)
            s = Side(border_style="thin", color="D1D5DB")
            cell.border = Border(left=s, right=s, top=s, bottom=s)

        def _data(cell, row_idx, bold=False, currency=False):
            cell.fill = PatternFill("solid", fgColor=LIGHT_BG if row_idx % 2 == 0 else "FFFFFF")
            cell.font = Font(bold=bold, size=9)
            cell.alignment = Alignment(vertical="center")
            s = Side(border_style="thin", color="E5E7EB")
            cell.border = Border(left=s, right=s, top=s, bottom=s)
            if currency:
                cell.number_format = '#,##0.00'

        def _col_widths(ws, widths):
            for i, w in enumerate(widths, 1):
                ws.column_dimensions[get_column_letter(i)].width = w

        def _title_rows(ws, sheet_title, ncols):
            ws.merge_cells(start_row=1, start_column=1, end_row=1, end_column=ncols)
            c = ws.cell(1, 1, co.get("name", ""))
            c.font = Font(bold=True, size=14, color=PRIMARY)
            c.alignment = Alignment(horizontal="center")
            ws.merge_cells(start_row=2, start_column=1, end_row=2, end_column=ncols)
            c = ws.cell(2, 1, sheet_title)
            c.font = Font(bold=True, size=11, color=ACCENT)
            c.alignment = Alignment(horizontal="center")
            ws.merge_cells(start_row=3, start_column=1, end_row=3, end_column=ncols)
            c = ws.cell(3, 1, f"Period: {start_date} to {end_date}  |  Generated: {datetime.now().strftime('%d %b %Y %H:%M')}")
            c.font = Font(italic=True, size=9, color="6B7280")
            c.alignment = Alignment(horizontal="center")
            ws.row_dimensions[4].height = 30

        wb = openpyxl.Workbook()

        # ── Sheet 1: Orders ────────────────────────────────────────────────────
        ws_o = wb.active
        ws_o.title = "Orders"
        O_COLS = ["Order #", "Date", "Customer", "Status", "Items", "Subtotal", "Tax", "Grand Total", "Tracking #"]
        _title_rows(ws_o, "Sales Orders Report", len(O_COLS))
        for c, h in enumerate(O_COLS, 1):
            _header(ws_o.cell(4, c, h))

        order_total = 0.0
        for ri, (order, cname) in enumerate(orders, 5):
            vals = [
                order.order_number,
                order.created_at.strftime("%d %b %Y") if order.created_at else "",
                cname or "",
                order.status.value if order.status else "",
                len(order.items) if order.items else 0,
                float(order.subtotal or 0),
                float(order.tax_total or 0),
                float(order.grand_total or 0),
                order.tracking_number or "",
            ]
            for ci, v in enumerate(vals, 1):
                _data(ws_o.cell(ri, ci, v), ri, currency=ci in (6, 7, 8))
            order_total += float(order.grand_total or 0)

        sr = len(orders) + 5
        for ci in range(1, len(O_COLS) + 1):
            c = ws_o.cell(sr, ci)
            c.font = Font(bold=True, color="FFFFFF")
            c.fill = PatternFill("solid", fgColor=PRIMARY)
        ws_o.cell(sr, 1, "TOTAL")
        tc = ws_o.cell(sr, 8, order_total)
        tc.number_format = '#,##0.00'

        _col_widths(ws_o, [15, 13, 22, 14, 8, 16, 14, 18, 16])
        ws_o.freeze_panes = "A5"

        # ── Sheet 2: Quotations ────────────────────────────────────────────────
        ws_q = wb.create_sheet("Quotations")
        Q_COLS = ["Reference", "Date", "Customer", "Category", "Status", "Discount %", "Grand Total", "Valid Till", "Sales Person"]
        _title_rows(ws_q, "Quotations Report", len(Q_COLS))
        for c, h in enumerate(Q_COLS, 1):
            _header(ws_q.cell(4, c, h))

        for ri, (q, cname) in enumerate(quotations, 5):
            sp = db.execute(select(User.full_name).where(User.id == q.sales_person_id)).scalar_one_or_none() if q.sales_person_id else None
            vals = [
                q.reference or q.quotation_number,
                q.created_at.strftime("%d %b %Y") if q.created_at else "",
                cname or "",
                q.customer_category or "",
                q.status.value if q.status else "",
                float(q.effective_discount_percent or 0),
                float(q.grand_total or 0),
                q.valid_till.strftime("%d %b %Y") if q.valid_till else "",
                sp or "",
            ]
            for ci, v in enumerate(vals, 1):
                _data(ws_q.cell(ri, ci, v), ri, currency=ci == 7)

        _col_widths(ws_q, [18, 13, 22, 14, 16, 12, 18, 13, 20])
        ws_q.freeze_panes = "A5"

        # ── Sheet 3: Summary ───────────────────────────────────────────────────
        ws_s = wb.create_sheet("Summary")
        _title_rows(ws_s, "Executive Summary", 2)
        converted_q = sum(1 for q, _ in quotations if q.status and q.status.value == "converted")
        conv_rate = round(converted_q / len(quotations) * 100, 1) if quotations else 0.0

        s = Side(border_style="thin", color="E5E7EB")
        rows_kv = [
            ("Report Period",       f"{start_date} to {end_date}"),
            ("Total Orders",        len(orders)),
            ("Total Order Revenue", order_total),
            ("Total Quotations",    len(quotations)),
            ("Converted",           converted_q),
            ("Conversion Rate",     f"{conv_rate}%"),
        ]
        for ri, (k, v) in enumerate(rows_kv, 5):
            kc = ws_s.cell(ri, 1, k)
            kc.font = Font(bold=True, size=10)
            kc.fill = PatternFill("solid", fgColor=LIGHT_BG)
            kc.border = Border(left=s, right=s, top=s, bottom=s)
            vc = ws_s.cell(ri, 2, v)
            vc.alignment = Alignment(horizontal="right")
            vc.border = Border(left=s, right=s, top=s, bottom=s)
            if k == "Total Order Revenue":
                vc.number_format = '#,##0.00'
                vc.font = Font(bold=True, size=10)

        ws_s.column_dimensions["A"].width = 26
        ws_s.column_dimensions["B"].width = 22

        buf = io.BytesIO()
        wb.save(buf)
        report_bytes = buf.getvalue()

        filename = f"sales_report_{start_date}_{end_date}.xlsx"
        _send_report_email(
            to=email,
            subject=f"Sales Report {start_date} to {end_date} — {co.get('name', '')}",
            body=(
                f"Sales report for {start_date} to {end_date}.\n\n"
                f"Orders: {len(orders)}  |  Revenue: ₹{order_total:,.2f}\n"
                f"Quotations: {len(quotations)}  |  Converted: {converted_q}  |  Rate: {conv_rate}%\n\n"
                f"Generated by {co.get('name', 'LuxBath')} on {datetime.now().strftime('%d %b %Y %H:%M')}"
            ),
            data=report_bytes,
            filename=filename,
        )
        logger.info("Sales report done: %d orders, %d quotations", len(orders), len(quotations))
        return filename

    except Exception as exc:
        logger.error("Sales report generation failed: %s", exc, exc_info=True)
        raise self.retry(exc=exc, countdown=120)
    finally:
        db.close()
