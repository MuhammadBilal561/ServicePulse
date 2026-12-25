from datetime import datetime

from sqlalchemy import (
    BigInteger,
    Boolean,
    DateTime,
    ForeignKey,
    Identity,
    Index,
    String,
    Text,
    UniqueConstraint,
    func,
    text,
)
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.db.base import Base


class ServiceGroup(Base):
    """A group of monitored services owned by one user."""

    __tablename__ = "service_groups"
    __table_args__ = (
        UniqueConstraint("user_id", "name", name="uq_service_groups_user_id_name"),
        Index("ix_service_groups_user_id", "user_id"),
    )

    group_id: Mapped[int] = mapped_column(
        BigInteger, Identity(), primary_key=True
    )
    user_id: Mapped[int] = mapped_column(
        BigInteger,
        ForeignKey("users.user_id", ondelete="RESTRICT"),
        nullable=False,
    )
    name: Mapped[str] = mapped_column(String(100), nullable=False)
    description: Mapped[str | None] = mapped_column(Text, nullable=True)
    is_active: Mapped[bool] = mapped_column(
        Boolean, nullable=False, default=True, server_default=text("true")
    )
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, server_default=func.now()
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, server_default=func.now()
    )

    services: Mapped[list["Service"]] = relationship(back_populates="group")


class Service(Base):
    """A monitored service that points at an approved simulator target."""

    __tablename__ = "services"
    __table_args__ = (
        UniqueConstraint("group_id", "name", name="uq_services_group_id_name"),
        Index("ix_services_group_id", "group_id"),
    )

    service_id: Mapped[int] = mapped_column(
        BigInteger, Identity(), primary_key=True
    )
    group_id: Mapped[int] = mapped_column(
        BigInteger,
        ForeignKey("service_groups.group_id", ondelete="RESTRICT"),
        nullable=False,
    )
    name: Mapped[str] = mapped_column(String(150), nullable=False)
    description: Mapped[str | None] = mapped_column(Text, nullable=True)
    # target_key identifies an approved simulator target. It is not a
    # user-supplied URL.
    target_key: Mapped[str] = mapped_column(String(100), nullable=False)
    is_active: Mapped[bool] = mapped_column(
        Boolean, nullable=False, default=True, server_default=text("true")
    )
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, server_default=func.now()
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, server_default=func.now()
    )

    group: Mapped["ServiceGroup"] = relationship(back_populates="services")
