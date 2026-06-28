from sqlalchemy import String, Text, Enum, ForeignKey, DateTime, Integer, Boolean
from sqlalchemy.orm import Mapped, mapped_column, relationship
from sqlalchemy.sql import func
from app.core.database import Base
import enum


class ServiceStatus(str, enum.Enum):
    pending = "pending"
    assigned = "assigned"
    in_progress = "in_progress"
    completed = "completed"
    closed = "closed"


class ServiceBooking(Base):
    __tablename__ = "service_bookings"

    id: Mapped[int] = mapped_column(primary_key=True)
    booking_number: Mapped[str] = mapped_column(String(50), unique=True, index=True)
    customer_id: Mapped[int] = mapped_column(ForeignKey("users.id"))
    product_id: Mapped[int | None] = mapped_column(ForeignKey("products.id"))
    complaint: Mapped[str] = mapped_column(Text)
    preferred_date: Mapped[DateTime | None] = mapped_column(DateTime(timezone=True))
    preferred_time: Mapped[str | None] = mapped_column(String(50))
    status: Mapped[ServiceStatus] = mapped_column(Enum(ServiceStatus), default=ServiceStatus.pending)
    assigned_engineer_id: Mapped[int | None] = mapped_column(ForeignKey("users.id"))
    notes: Mapped[str | None] = mapped_column(Text)
    engineer_notes: Mapped[str | None] = mapped_column(Text)
    customer_signature_url: Mapped[str | None] = mapped_column(String(500))
    is_warranty: Mapped[bool] = mapped_column(Boolean, default=False)
    completed_at: Mapped[DateTime | None] = mapped_column(DateTime(timezone=True))
    created_at: Mapped[DateTime] = mapped_column(DateTime(timezone=True), server_default=func.now())
    updated_at: Mapped[DateTime] = mapped_column(DateTime(timezone=True), onupdate=func.now(), server_default=func.now())

    customer: Mapped["User"] = relationship("User", foreign_keys=[customer_id], back_populates="service_bookings")
    assigned_engineer: Mapped["User | None"] = relationship("User", foreign_keys=[assigned_engineer_id])
    images: Mapped[list["ServiceImage"]] = relationship("ServiceImage", back_populates="booking", cascade="all, delete-orphan")


class ServiceImage(Base):
    __tablename__ = "service_images"

    id: Mapped[int] = mapped_column(primary_key=True)
    booking_id: Mapped[int] = mapped_column(ForeignKey("service_bookings.id", ondelete="CASCADE"))
    url: Mapped[str] = mapped_column(String(500))
    image_type: Mapped[str] = mapped_column(String(20))  # before / after
    uploaded_by: Mapped[int | None] = mapped_column(ForeignKey("users.id"))
    created_at: Mapped[DateTime] = mapped_column(DateTime(timezone=True), server_default=func.now())

    booking: Mapped["ServiceBooking"] = relationship("ServiceBooking", back_populates="images")
