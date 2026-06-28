from sqlalchemy import String, Integer, ForeignKey, Text, Enum, DateTime, Boolean
from sqlalchemy.orm import Mapped, mapped_column, relationship
from sqlalchemy.sql import func
from app.core.database import Base
import enum


class SendChannel(str, enum.Enum):
    email = "email"
    whatsapp = "whatsapp"


class SendStatus(str, enum.Enum):
    queued = "queued"
    sent = "sent"
    delivered = "delivered"
    failed = "failed"


class QuotationSend(Base):
    """Tracks every email/WhatsApp dispatch of a quotation."""
    __tablename__ = "quotation_sends"

    id: Mapped[int] = mapped_column(primary_key=True)
    quotation_id: Mapped[int] = mapped_column(ForeignKey("quotations.id", ondelete="CASCADE"))
    channel: Mapped[SendChannel] = mapped_column(Enum(SendChannel))
    recipient: Mapped[str] = mapped_column(String(255))   # email or phone number
    status: Mapped[SendStatus] = mapped_column(Enum(SendStatus), default=SendStatus.queued)
    message_sid: Mapped[str | None] = mapped_column(String(100))   # Twilio SID or SMTP msg-id
    error: Mapped[str | None] = mapped_column(Text)
    retry_count: Mapped[int] = mapped_column(Integer, default=0)
    sent_at: Mapped[DateTime | None] = mapped_column(DateTime(timezone=True))
    delivered_at: Mapped[DateTime | None] = mapped_column(DateTime(timezone=True))
    viewed_at: Mapped[DateTime | None] = mapped_column(DateTime(timezone=True))
    pdf_url: Mapped[str | None] = mapped_column(String(500))
    sent_by: Mapped[int | None] = mapped_column(ForeignKey("users.id"))
    created_at: Mapped[DateTime] = mapped_column(DateTime(timezone=True), server_default=func.now())

    quotation: Mapped["Quotation"] = relationship("Quotation")
    sender: Mapped["User | None"] = relationship("User", foreign_keys="QuotationSend.sent_by")
