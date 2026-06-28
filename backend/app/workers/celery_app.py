from celery import Celery
from app.core.config import settings

celery_app = Celery(
    "jacuzzi",
    broker=settings.REDIS_URL,
    backend=settings.REDIS_URL,
    include=["app.workers.notifications", "app.workers.reports", "app.workers.quotation_tasks"],
)

from celery.schedules import crontab

celery_app.conf.update(
    task_serializer="json",
    result_serializer="json",
    accept_content=["json"],
    timezone="Asia/Kolkata",
    enable_utc=True,
    task_track_started=True,
    beat_schedule={
        "expire-quotations-daily": {
            "task": "expire_quotations",
            "schedule": crontab(hour=0, minute=30),   # 00:30 IST daily
        },
        "expiry-reminders-daily": {
            "task": "send_expiry_reminders",
            "schedule": crontab(hour=9, minute=0),    # 09:00 IST daily
        },
    },
)
