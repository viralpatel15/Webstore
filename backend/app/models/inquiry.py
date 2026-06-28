from sqlalchemy import String, Text, Enum, ForeignKey, DateTime, JSON
from sqlalchemy.orm import Mapped, mapped_column, relationship
from sqlalchemy.sql import func
from app.core.database import Base
import enum


class InquirySource(str, enum.Enum):
    website = "website"
    whatsapp = "whatsapp"
    phone = "phone"
    walk_in = "walk_in"


class InquiryStatus(str, enum.Enum):
    new = "new"
    contacted = "contacted"
    quotation_sent = "quotation_sent"
    negotiation = "negotiation"
    won = "won"
    lost = "lost"


class Inquiry(Base):
    __tablename__ = "inquiries"

    id: Mapped[int] = mapped_column(primary_key=True)
    inquiry_number: Mapped[str] = mapped_column(String(50), unique=True, index=True)
    customer_id: Mapped[int | None] = mapped_column(ForeignKey("users.id"))
    name: Mapped[str] = mapped_column(String(150))
    email: Mapped[str | None] = mapped_column(String(255))
    phone: Mapped[str | None] = mapped_column(String(20))
    message: Mapped[str | None] = mapped_column(Text)
    source: Mapped[InquirySource] = mapped_column(Enum(InquirySource), default=InquirySource.website)
    status: Mapped[InquiryStatus] = mapped_column(Enum(InquiryStatus), default=InquiryStatus.new)
    assigned_to: Mapped[int | None] = mapped_column(ForeignKey("users.id"))
    product_ids: Mapped[list | None] = mapped_column(JSON)
    follow_up_date: Mapped[DateTime | None] = mapped_column(DateTime(timezone=True))
    notes: Mapped[str | None] = mapped_column(Text)
    converted_to_order_id: Mapped[int | None] = mapped_column(ForeignKey("orders.id"))
    created_at: Mapped[DateTime] = mapped_column(DateTime(timezone=True), server_default=func.now())
    updated_at: Mapped[DateTime] = mapped_column(DateTime(timezone=True), onupdate=func.now(), server_default=func.now())

    customer: Mapped["User | None"] = relationship("User", foreign_keys=[customer_id], back_populates="inquiries")
    assigned_user: Mapped["User | None"] = relationship("User", foreign_keys=[assigned_to])
