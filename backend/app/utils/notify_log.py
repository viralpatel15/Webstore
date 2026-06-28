"""Utility to persist failed notification attempts to the DB for admin review."""
import logging
from app.workers.celery_app import celery_app

logger = logging.getLogger(__name__)


@celery_app.task(name="log_failed_notification")
def log_failed_notification(
    task_name: str,
    channel: str,
    recipient: str | None,
    subject: str | None,
    payload: dict | None,
    error: str,
    retry_count: int = 0,
):
    """Persist a failed notification record synchronously via a separate Celery task."""
    import asyncio
    from sqlalchemy.ext.asyncio import create_async_engine, async_sessionmaker, AsyncSession
    from app.core.config import settings
    from app.models.failed_notification import FailedNotification

    async def _save():
        engine = create_async_engine(settings.DATABASE_URL)
        SessionLocal = async_sessionmaker(engine, class_=AsyncSession, expire_on_commit=False)
        async with SessionLocal() as session:
            record = FailedNotification(
                task_name=task_name,
                channel=channel,
                recipient=recipient,
                subject=subject,
                payload=payload,
                error=error[:2000] if error else None,
                retry_count=retry_count,
            )
            session.add(record)
            await session.commit()
        await engine.dispose()

    try:
        asyncio.run(_save())
    except Exception as e:
        logger.error("Could not persist failed_notification record: %s", e)


def record_failure(task_name: str, channel: str, recipient: str | None,
                   subject: str | None, payload: dict | None,
                   error: str, retry_count: int = 0):
    """Fire-and-forget: queue a DB write for a failed notification. Never raises."""
    try:
        log_failed_notification.delay(task_name, channel, recipient, subject, payload, str(error), retry_count)
    except Exception:
        logger.error("Celery unavailable — failed_notification not persisted for %s", task_name)
