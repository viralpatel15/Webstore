from sqlalchemy import String, Integer, ForeignKey, Text, Enum, DateTime, Boolean
from sqlalchemy.orm import Mapped, mapped_column, relationship
from sqlalchemy.sql import func
from app.core.database import Base
import enum


class FollowUpType(str, enum.Enum):
    call = "call"
    meeting = "meeting"
    email = "email"
    whatsapp = "whatsapp"
    site_visit = "site_visit"


class FollowUpStatus(str, enum.Enum):
    pending = "pending"
    completed = "completed"
    cancelled = "cancelled"


class FollowUp(Base):
    __tablename__ = "follow_ups"

    id: Mapped[int] = mapped_column(primary_key=True)
    quotation_id: Mapped[int | None] = mapped_column(ForeignKey("quotations.id", ondelete="CASCADE"), nullable=True)
    # Polymorphic link — when linked_type is set, quotation_id may be null
    linked_type: Mapped[str | None] = mapped_column(String(50), nullable=True)  # "inquiry" | "quotation"
    linked_id: Mapped[int | None] = mapped_column(Integer, nullable=True)
    type: Mapped[FollowUpType] = mapped_column(Enum(FollowUpType))
    status: Mapped[FollowUpStatus] = mapped_column(Enum(FollowUpStatus), default=FollowUpStatus.pending)
    scheduled_at: Mapped[DateTime] = mapped_column(DateTime(timezone=True))
    completed_at: Mapped[DateTime | None] = mapped_column(DateTime(timezone=True))
    assigned_to: Mapped[int | None] = mapped_column(ForeignKey("users.id"))
    notes: Mapped[str | None] = mapped_column(Text)
    outcome: Mapped[str | None] = mapped_column(Text)
    next_followup_date: Mapped[DateTime | None] = mapped_column(DateTime(timezone=True))
    created_by: Mapped[int | None] = mapped_column(ForeignKey("users.id"))
    created_at: Mapped[DateTime] = mapped_column(DateTime(timezone=True), server_default=func.now())
    updated_at: Mapped[DateTime] = mapped_column(
        DateTime(timezone=True), onupdate=func.now(), server_default=func.now()
    )

    quotation: Mapped["Quotation"] = relationship("Quotation")
    assignee: Mapped["User | None"] = relationship("User", foreign_keys="FollowUp.assigned_to")
    creator: Mapped["User | None"] = relationship("User", foreign_keys="FollowUp.created_by")
