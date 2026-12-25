from datetime import datetime

from sqlalchemy import (
    BigInteger,
    Boolean,
    CheckConstraint,
    DateTime,
    ForeignKey,
    Identity,
    Index,
    String,
    Text,
    func,
    text,
)
from sqlalchemy.orm import Mapped, mapped_column

from app.db.base import Base


class MaintenanceWindow(Base):
    """A one-time maintenance window for one service."""

    __tablename__ = "maintenance_windows"
    __table_args__ = (
        CheckConstraint(
            "starts_at < ends_at", name="ck_maintenance_windows_starts_before_ends"
        ),
        Index(
            "ix_maintenance_windows_service_id_is_active_starts_at",
            "service_id",
            "is_active",
            "starts_at",
        ),
    )

    maintenance_window_id: Mapped[int] = mapped_column(
        BigInteger, Identity(), primary_key=True
    )
    service_id: Mapped[int] = mapped_column(
        BigInteger,
        ForeignKey("services.service_id", ondelete="RESTRICT"),
        nullable=False,
    )
    name: Mapped[str] = mapped_column(String(150), nullable=False)
    description: Mapped[str | None] = mapped_column(Text, nullable=True)
    starts_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False
    )
    ends_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False
    )
    is_active: Mapped[bool] = mapped_column(
        Boolean, nullable=False, default=True, server_default=text("true")
    )
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, server_default=func.now()
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, server_default=func.now()
    )
