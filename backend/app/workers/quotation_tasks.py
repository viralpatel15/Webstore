"""Quotation background tasks: email, WhatsApp sends + expiry sweep."""
from app.workers.notifications import send_quotation_email, send_quotation_whatsapp  # noqa: F401
from app.workers.celery_app import celery_app
import logging

logger = logging.getLogger(__name__)


@celery_app.task(name="expire_quotations")
def expire_quotations():
    """Mark sent/approved quotations as expired if valid_till has passed.

    Schedule via Celery Beat: run once daily.
    """
    import asyncio
    from datetime import datetime, timezone
    from sqlalchemy import select
    from app.core.database import AsyncSessionLocal
    from app.models.quotation import Quotation, QuotationStatus

    async def _run():
        async with AsyncSessionLocal() as db:
            now = datetime.now(timezone.utc)
            result = await db.execute(
                select(Quotation).where(
                    Quotation.valid_till < now,
                    Quotation.status.in_([
                        QuotationStatus.approved,
                        QuotationStatus.sent,
                        QuotationStatus.viewed,
                    ]),
                    Quotation.is_latest.is_(True),
                )
            )
            quotations = result.scalars().all()
            for q in quotations:
                q.status = QuotationStatus.expired
                logger.info(f"Expired quotation {q.reference}")
            if quotations:
                await db.commit()
                logger.info(f"Expired {len(quotations)} quotations")

    asyncio.run(_run())


@celery_app.task(name="send_expiry_reminders")
def send_expiry_reminders():
    """Send WhatsApp/email reminder for quotations expiring within 3 days.

    Schedule via Celery Beat: run once daily.
    """
    import asyncio
    from datetime import datetime, timezone, timedelta
    from sqlalchemy import select
    from sqlalchemy.orm import selectinload
    from app.core.database import AsyncSessionLocal
    from app.models.quotation import Quotation, QuotationStatus
    from app.models.user import User
    from app.utils.company import get_company_dict
    from app.workers.notifications import _send_email

    async def _run():
        async with AsyncSessionLocal() as db:
            now = datetime.now(timezone.utc)
            window_end = now + timedelta(days=3)
            result = await db.execute(
                select(Quotation)
                .options(selectinload(Quotation.items))
                .where(
                    Quotation.valid_till >= now,
                    Quotation.valid_till <= window_end,
                    Quotation.status.in_([
                        QuotationStatus.sent,
                        QuotationStatus.viewed,
                    ]),
                    Quotation.is_latest.is_(True),
                )
            )
            quotations = result.scalars().all()
            co = await get_company_dict(db)
            for q in quotations:
                customer = (await db.execute(
                    select(User).where(User.id == q.customer_id)
                )).scalar_one_or_none()
                if not customer or not customer.email:
                    continue
                days_left = (q.valid_till.replace(tzinfo=timezone.utc) - now).days + 1
                subject = f"Reminder: Quotation {q.reference} expires in {days_left} day(s)"
                body = f"""
                <p>Dear {customer.full_name},</p>
                <p>Your quotation <strong>{q.reference}</strong> for
                   ₹{q.grand_total:,.2f} expires in <strong>{days_left} day(s)</strong>
                   on {str(q.valid_till)[:10]}.</p>
                <p>Please log in to accept or contact us for an extension.</p>
                <p>— {co.get('name', '')}</p>
                """
                try:
                    _send_email(to=customer.email, subject=subject, body=body)
                    logger.info(f"Sent expiry reminder for {q.reference} to {customer.email}")
                except Exception as exc:
                    logger.error(f"Failed to send expiry reminder for {q.reference}: {exc}")

    asyncio.run(_run())
