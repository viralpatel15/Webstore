from sqlalchemy import String, Boolean, Enum, DateTime, Text, Integer, ForeignKey
from sqlalchemy.orm import Mapped, mapped_column, relationship
from sqlalchemy.sql import func
from app.core.database import Base
import enum


class UserRole(str, enum.Enum):
    admin = "admin"
    sales = "sales"
    engineer = "engineer"
    customer = "customer"


class User(Base):
    __tablename__ = "users"

    id: Mapped[int] = mapped_column(primary_key=True, index=True)
    full_name: Mapped[str] = mapped_column(String(150))
    email: Mapped[str] = mapped_column(String(255), unique=True, index=True)
    phone: Mapped[str | None] = mapped_column(String(20), unique=True, index=True)
    hashed_password: Mapped[str | None] = mapped_column(String(255))
    role: Mapped[UserRole] = mapped_column(Enum(UserRole), default=UserRole.customer)
    is_active: Mapped[bool] = mapped_column(Boolean, default=True)
    is_verified: Mapped[bool] = mapped_column(Boolean, default=False)
    avatar_url: Mapped[str | None] = mapped_column(String(500))
    google_id: Mapped[str | None] = mapped_column(String(255), unique=True)
    otp: Mapped[str | None] = mapped_column(String(10))
    otp_expires_at: Mapped[DateTime | None] = mapped_column(DateTime(timezone=True))
    address: Mapped[str | None] = mapped_column(Text)           # address line 1
    address_line2: Mapped[str | None] = mapped_column(Text)
    city: Mapped[str | None] = mapped_column(String(100))
    state: Mapped[str | None] = mapped_column(String(100))
    pincode: Mapped[str | None] = mapped_column(String(10))
    gst_number: Mapped[str | None] = mapped_column(String(20))
    # Staff profile fields
    department: Mapped[str | None] = mapped_column(String(100))
    designation: Mapped[str | None] = mapped_column(String(100))
    manager_id: Mapped[int | None] = mapped_column(Integer, ForeignKey("users.id", ondelete="SET NULL"))
    data_scope: Mapped[str] = mapped_column(String(20), default="own")  # own | team | all
    # Security fields
    deleted_at: Mapped[DateTime | None] = mapped_column(DateTime(timezone=True))
    last_login: Mapped[DateTime | None] = mapped_column(DateTime(timezone=True))
    failed_login_count: Mapped[int] = mapped_column(Integer, default=0)
    locked_until: Mapped[DateTime | None] = mapped_column(DateTime(timezone=True))
    password_changed_at: Mapped[DateTime | None] = mapped_column(DateTime(timezone=True))
    created_at: Mapped[DateTime] = mapped_column(DateTime(timezone=True), server_default=func.now())
    updated_at: Mapped[DateTime] = mapped_column(DateTime(timezone=True), onupdate=func.now(), server_default=func.now())

    orders: Mapped[list["Order"]] = relationship("Order", foreign_keys="Order.customer_id", back_populates="customer")
    inquiries: Mapped[list["Inquiry"]] = relationship("Inquiry", foreign_keys="Inquiry.customer_id", back_populates="customer")
    service_bookings: Mapped[list["ServiceBooking"]] = relationship("ServiceBooking", foreign_keys="ServiceBooking.customer_id", back_populates="customer")
    user_roles: Mapped[list["UserRole"]] = relationship("UserRole", foreign_keys="UserRole.user_id", cascade="all, delete-orphan")
