from sqlalchemy import String, Integer, ForeignKey, Enum, DateTime
from sqlalchemy.orm import Mapped, mapped_column, relationship
from sqlalchemy.sql import func
from app.core.database import Base
import enum


class AttachmentType(str, enum.Enum):
    drawing = "drawing"
    boq = "boq"
    site_image = "site_image"
    product_catalog = "product_catalog"
    technical_document = "technical_document"
    other = "other"


class QuotationAttachment(Base):
    __tablename__ = "quotation_attachments"

    id: Mapped[int] = mapped_column(primary_key=True)
    quotation_id: Mapped[int] = mapped_column(ForeignKey("quotations.id", ondelete="CASCADE"))
    type: Mapped[AttachmentType] = mapped_column(Enum(AttachmentType), default=AttachmentType.other)
    filename: Mapped[str] = mapped_column(String(255))
    url: Mapped[str] = mapped_column(String(500))
    size_bytes: Mapped[int | None] = mapped_column(Integer)
    uploaded_by: Mapped[int | None] = mapped_column(ForeignKey("users.id"))
    created_at: Mapped[DateTime] = mapped_column(DateTime(timezone=True), server_default=func.now())

    uploader: Mapped["User | None"] = relationship("User", foreign_keys="QuotationAttachment.uploaded_by")
