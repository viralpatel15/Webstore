import logging
from app.workers.celery_app import celery_app
from app.core.config import settings

logger = logging.getLogger(__name__)


@celery_app.task(name="send_order_confirmation", bind=True, max_retries=3)
def send_order_confirmation(self, order_id: int, customer_email: str):
    try:
        _send_email(
            to=customer_email,
            subject=f"Order Confirmed - #{order_id}",
            body=f"Your order #{order_id} has been received. We will contact you shortly.",
        )
        logger.info(f"Order confirmation sent to {customer_email}")
    except Exception as exc:
        logger.error(f"Failed to send confirmation: {exc}")
        raise self.retry(exc=exc, countdown=60)


@celery_app.task(name="send_service_confirmation", bind=True, max_retries=3)
def send_service_confirmation(self, booking_id: int, customer_email: str):
    try:
        _send_email(
            to=customer_email,
            subject=f"Service Booking Confirmed - #{booking_id}",
            body=f"Your service booking #{booking_id} has been submitted. An engineer will be assigned shortly.",
        )
    except Exception as exc:
        raise self.retry(exc=exc, countdown=60)


@celery_app.task(name="send_whatsapp_message", bind=True, max_retries=3)
def send_whatsapp_message(self, to_number: str, message: str):
    if not settings.TWILIO_ACCOUNT_SID:
        logger.warning("Twilio not configured, skipping WhatsApp")
        return
    try:
        from twilio.rest import Client
        client = Client(settings.TWILIO_ACCOUNT_SID, settings.TWILIO_AUTH_TOKEN)
        client.messages.create(
            from_=settings.TWILIO_WHATSAPP,
            body=message,
            to=f"whatsapp:{to_number}",
        )
    except Exception as exc:
        raise self.retry(exc=exc, countdown=60)


@celery_app.task(name="send_sms", bind=True, max_retries=3)
def send_sms(self, to_number: str, message: str):
    if not settings.TWILIO_ACCOUNT_SID:
        logger.warning("Twilio not configured, skipping SMS")
        return
    try:
        from twilio.rest import Client
        client = Client(settings.TWILIO_ACCOUNT_SID, settings.TWILIO_AUTH_TOKEN)
        client.messages.create(from_=settings.TWILIO_PHONE, body=message, to=to_number)
    except Exception as exc:
        raise self.retry(exc=exc, countdown=60)


def _send_email(to: str, subject: str, body: str, attachment_bytes: bytes | None = None, attachment_name: str = "quotation.pdf"):
    if not settings.SMTP_USER:
        logger.warning("SMTP not configured, skipping email")
        return
    import smtplib
    from email.mime.text import MIMEText
    from email.mime.multipart import MIMEMultipart
    from email.mime.application import MIMEApplication

    if attachment_bytes:
        msg = MIMEMultipart()
        msg.attach(MIMEText(body, "html"))
        part = MIMEApplication(attachment_bytes, Name=attachment_name)
        part["Content-Disposition"] = f'attachment; filename="{attachment_name}"'
        msg.attach(part)
    else:
        msg = MIMEMultipart()
        msg.attach(MIMEText(body, "html"))

    msg["Subject"] = subject
    msg["From"] = settings.EMAIL_FROM
    msg["To"] = to
    with smtplib.SMTP(settings.SMTP_HOST, settings.SMTP_PORT) as server:
        server.starttls()
        server.login(settings.SMTP_USER, settings.SMTP_PASSWORD)
        server.send_message(msg)


@celery_app.task(name="send_quotation_email", bind=True, max_retries=3)
def send_quotation_email(self, send_id: int):
    """Fetch QuotationSend row, generate PDF, send email, update status."""
    import asyncio
    from app.core.database import AsyncSessionLocal
    from app.models.quotation_send import QuotationSend, SendStatus
    from app.models.quotation import Quotation
    from app.models.user import User
    from sqlalchemy import select
    from sqlalchemy.orm import selectinload
    from app.utils.pdf_generator import generate_quotation_pdf
    from datetime import datetime, timezone

    async def _run():
        async with AsyncSessionLocal() as db:
            send = (await db.execute(select(QuotationSend).where(QuotationSend.id == send_id))).scalar_one_or_none()
            if not send:
                return
            q = (await db.execute(
                select(Quotation).options(selectinload(Quotation.items), selectinload(Quotation.approvals))
                .where(Quotation.id == send.quotation_id)
            )).scalar_one_or_none()
            if not q:
                return
            customer = (await db.execute(select(User).where(User.id == q.customer_id))).scalar_one_or_none()
            try:
                from app.utils.company import get_company_dict
                co = await get_company_dict(db)
                q_dict = _quotation_to_dict(q, customer)
                from app.core.security import create_portal_token
                portal_token = create_portal_token(q.id)
                portal_url = f"{co['frontend_url']}/quotation/{q.reference}?token={portal_token}"
                pdf_bytes = generate_quotation_pdf(q_dict, company=co, portal_url=portal_url)
                html_body = _quotation_email_html(q, customer, portal_token, co)
                _send_email(
                    to=send.recipient,
                    subject=f"Quotation {q.reference} — {q.project_name or co['name']}",
                    body=html_body,
                    attachment_bytes=pdf_bytes,
                    attachment_name=f"{q.reference}.pdf",
                )
                send.status = SendStatus.sent
                send.sent_at = datetime.now(timezone.utc)
            except Exception as exc:
                send.status = SendStatus.failed
                send.error = str(exc)
                raise
            finally:
                await db.commit()

    try:
        asyncio.run(_run())
    except Exception as exc:
        raise self.retry(exc=exc, countdown=60)


@celery_app.task(name="send_quotation_whatsapp", bind=True, max_retries=3)
def send_quotation_whatsapp(self, send_id: int):
    """Send quotation WhatsApp message with PDF link via Twilio."""
    import asyncio
    from app.core.database import AsyncSessionLocal
    from app.models.quotation_send import QuotationSend, SendStatus
    from app.models.quotation import Quotation
    from app.models.user import User
    from sqlalchemy import select
    from sqlalchemy.orm import selectinload
    from app.utils.pdf_generator import generate_quotation_pdf
    from app.utils.storage import _save_bytes_local
    from datetime import datetime, timezone

    async def _run():
        async with AsyncSessionLocal() as db:
            send = (await db.execute(select(QuotationSend).where(QuotationSend.id == send_id))).scalar_one_or_none()
            if not send:
                return
            q = (await db.execute(
                select(Quotation).options(selectinload(Quotation.items))
                .where(Quotation.id == send.quotation_id)
            )).scalar_one_or_none()
            if not q:
                return
            customer = (await db.execute(select(User).where(User.id == q.customer_id))).scalar_one_or_none()
            try:
                from app.utils.company import get_company_dict
                co = await get_company_dict(db)
                q_dict = _quotation_to_dict(q, customer)
                pdf_bytes = generate_quotation_pdf(q_dict, company=co, portal_url=f"{co['frontend_url']}/quotation/{q.reference}")
                pdf_url = _save_bytes_local(pdf_bytes, folder="quotations", filename=f"{q.reference}.pdf")
                send.pdf_url = pdf_url

                if not settings.TWILIO_ACCOUNT_SID:
                    logger.warning("Twilio not configured — WhatsApp skipped")
                    send.status = SendStatus.sent
                    send.sent_at = datetime.now(timezone.utc)
                    send.error = "Twilio not configured (dev mode)"
                    await db.commit()
                    return

                from twilio.rest import Client
                client = Client(settings.TWILIO_ACCOUNT_SID, settings.TWILIO_AUTH_TOKEN)
                wa_msg = (
                    f"*Quotation {q.reference}*\n"
                    f"Project: {q.project_name or '—'}\n"
                    f"Total: ₹{q.grand_total:,.2f}\n\n"
                    f"View & accept online:\n{co['frontend_url']}/quotation/{q.reference}\n\n"
                    f"Download PDF: {pdf_url}"
                )
                msg = client.messages.create(
                    from_=settings.TWILIO_WHATSAPP,
                    body=wa_msg,
                    to=f"whatsapp:{send.recipient}",
                )
                send.status = SendStatus.sent
                send.sent_at = datetime.now(timezone.utc)
                send.message_sid = msg.sid
            except Exception as exc:
                send.status = SendStatus.failed
                send.error = str(exc)
                raise
            finally:
                await db.commit()

    try:
        asyncio.run(_run())
    except Exception as exc:
        raise self.retry(exc=exc, countdown=60)


def _quotation_to_dict(q, customer) -> dict:
    return {
        "reference": q.reference,
        "version": q.version,
        "quotation_date": str(q.quotation_date)[:10] if q.quotation_date else "",
        "valid_till": str(q.valid_till)[:10] if q.valid_till else "",
        "customer_name": customer.full_name if customer else "",
        "customer_email": customer.email if customer else "",
        "customer_phone": customer.phone if customer else "",
        "customer_category": q.customer_category.value if hasattr(q.customer_category, "value") else q.customer_category,
        "project_name": q.project_name,
        "project_location": q.project_location,
        "place_of_supply": q.place_of_supply,
        "is_interstate": q.is_interstate,
        "subtotal": q.subtotal,
        "discount_total": q.discount_total,
        "taxable_amount": q.taxable_amount,
        "cgst": q.cgst,
        "sgst": q.sgst,
        "igst": q.igst,
        "tax_total": q.tax_total,
        "additional_charges": q.additional_charges or [],
        "additional_charges_total": q.additional_charges_total,
        "grand_total": q.grand_total,
        "effective_discount_percent": q.effective_discount_percent,
        "items": [
            {
                "product_name": it.product_name,
                "description": it.description,
                "quantity": it.quantity,
                "unit": it.unit,
                "rate": it.rate,
                "discount_percent": it.discount_percent,
                "tax_percent": it.tax_percent,
                "line_total": it.line_total,
            }
            for it in q.items
        ],
        "terms": q.terms or {},
        "notes": q.notes,
    }


def _quotation_email_html(q, customer, portal_token: str = "", co: dict | None = None) -> str:
    co = co or {}
    company_name = co.get("name", "")
    company_phone = co.get("phone", "")
    company_gst = co.get("gst_number", "")
    company_tagline = co.get("tagline", "")
    brand_primary = co.get("brand_primary", "#1e3a5f")
    brand_accent = co.get("brand_accent", "#c8960c")
    frontend_url = co.get("frontend_url", "http://localhost:3000")

    name = customer.full_name if customer else "Valued Customer"
    portal_url = (
        f"{frontend_url}/quotation/{q.reference}?token={portal_token}"
        if portal_token
        else f"{frontend_url}/quotation/{q.reference}"
    )
    footer_text = company_name
    if co.get("city"):
        footer_text += f" · {co.get('city')}, {co.get('state', '')}"
    if company_gst:
        footer_text += f" · GSTIN: {company_gst}"

    return f"""
    <div style="font-family:Arial,sans-serif;max-width:600px;margin:auto;color:#1f2937">
      <div style="background:{brand_primary};padding:24px 32px;border-radius:8px 8px 0 0">
        <h1 style="color:#fff;margin:0;font-size:22px">{company_name}</h1>
        <p style="color:{brand_accent};margin:4px 0 0;font-size:13px">{company_tagline}</p>
      </div>
      <div style="background:#fff;padding:28px 32px;border:1px solid #e5e7eb;border-top:none">
        <p style="font-size:15px">Dear <strong>{name}</strong>,</p>
        <p>Please find attached your quotation <strong>{q.reference}</strong>
           {f'for project <em>{q.project_name}</em>' if q.project_name else ''}.
        </p>
        <table style="width:100%;border-collapse:collapse;margin:16px 0;font-size:13px">
          <tr style="background:#f5f7fa">
            <td style="padding:8px 12px;color:#6b7280">Quotation No.</td>
            <td style="padding:8px 12px;font-weight:bold">{q.reference}</td>
          </tr>
          <tr>
            <td style="padding:8px 12px;color:#6b7280">Grand Total</td>
            <td style="padding:8px 12px;font-weight:bold;color:{brand_primary}">₹{q.grand_total:,.2f}</td>
          </tr>
          {'<tr style="background:#f5f7fa"><td style="padding:8px 12px;color:#6b7280">Valid Till</td><td style="padding:8px 12px">' + str(q.valid_till)[:10] + '</td></tr>' if q.valid_till else ''}
        </table>
        <p style="margin-top:20px">
          <a href="{portal_url}"
             style="background:{brand_primary};color:#fff;padding:10px 20px;border-radius:6px;text-decoration:none;font-size:13px">
            View &amp; Accept Online →
          </a>
        </p>
        <p style="margin-top:20px;font-size:12px;color:#6b7280">
          The PDF quotation is attached to this email.<br>
          {f'For any queries, call us at {company_phone} or reply to this email.' if company_phone else 'Reply to this email for any queries.'}
        </p>
      </div>
      <div style="background:#f5f7fa;padding:14px 32px;border-radius:0 0 8px 8px;font-size:11px;color:#9ca3af;text-align:center">
        {footer_text}
      </div>
    </div>
"""


@celery_app.task(name="send_password_reset_email", bind=True, max_retries=3)
def send_password_reset_email(self, email: str, full_name: str, reset_token: str):
    """Send a password-reset link to the user."""
    from app.core.config import settings as _settings
    try:
        frontend_url = _settings.NEXT_PUBLIC_FRONTEND_URL if hasattr(_settings, "NEXT_PUBLIC_FRONTEND_URL") else "http://localhost:3000"
    except Exception:
        frontend_url = "http://localhost:3000"

    reset_url = f"{frontend_url}/reset-password?token={reset_token}"
    subject = "Reset your password"
    body = f"""
    <div style="font-family:sans-serif;max-width:520px;margin:0 auto;border:1px solid #e5e7eb;border-radius:8px;overflow:hidden">
      <div style="background:#1e3a5f;padding:24px 32px">
        <h2 style="color:#fff;margin:0;font-size:20px">Password Reset Request</h2>
      </div>
      <div style="padding:24px 32px">
        <p>Hi {full_name or "there"},</p>
        <p>We received a request to reset your password. Click the button below to create a new password.</p>
        <p style="margin:24px 0">
          <a href="{reset_url}"
             style="background:#1e3a5f;color:#fff;padding:12px 24px;border-radius:6px;text-decoration:none;font-size:14px">
            Reset Password →
          </a>
        </p>
        <p style="font-size:12px;color:#6b7280">
          This link expires in 1 hour. If you did not request a password reset, please ignore this email.
        </p>
        <p style="font-size:12px;color:#6b7280">
          Or copy this URL: {reset_url}
        </p>
      </div>
    </div>
    """
    try:
        _send_email(to=email, subject=subject, body=body)
        logger.info("Password reset email sent to %s", email)
    except Exception as exc:
        logger.error("Failed to send password reset email to %s: %s", email, exc)
        raise self.retry(exc=exc, countdown=60)
