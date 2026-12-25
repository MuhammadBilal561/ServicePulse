from datetime import datetime

from sqlalchemy import (
    BigInteger,
    CheckConstraint,
    DateTime,
    ForeignKey,
    ForeignKeyConstraint,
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


class Incident(Base):
    """An open or resolved incident for one service."""

    __tablename__ = "incidents"
    __table_args__ = (
        ForeignKeyConstraint(
            ["service_id", "first_failure_result_id"],
            ["check_results.service_id", "check_results.result_id"],
            name="fk_incidents_service_first_failure_result",
            ondelete="RESTRICT",
        ),
        ForeignKeyConstraint(
            ["service_id", "opened_by_result_id"],
            ["check_results.service_id", "check_results.result_id"],
            name="fk_incidents_service_opened_by_result",
            ondelete="RESTRICT",
        ),
        ForeignKeyConstraint(
            ["service_id", "resolved_by_result_id"],
            ["check_results.service_id", "check_results.result_id"],
            name="fk_incidents_service_resolved_by_result",
            ondelete="RESTRICT",
        ),
        CheckConstraint(
            "status IN ('open', 'resolved')", name="ck_incidents_status"
        ),
        CheckConstraint(
            "started_at <= detected_at",
            name="ck_incidents_started_at_lte_detected_at",
        ),
        CheckConstraint(
            "(status = 'open' AND resolved_at IS NULL "
            "AND resolved_by_result_id IS NULL) OR "
            "(status = 'resolved' AND resolved_at IS NOT NULL "
            "AND resolved_by_result_id IS NOT NULL)",
            name="ck_incidents_resolution_state",
        ),
        Index(
            "ux_incidents_service_id_open",
            "service_id",
            unique=True,
            postgresql_where=text("status = 'open'"),
        ),
    )

    incident_id: Mapped[int] = mapped_column(
        BigInteger, Identity(), primary_key=True
    )
    service_id: Mapped[int] = mapped_column(
        BigInteger,
        ForeignKey("services.service_id", ondelete="RESTRICT"),
        nullable=False,
    )
    first_failure_result_id: Mapped[int] = mapped_column(BigInteger, nullable=False)
    opened_by_result_id: Mapped[int] = mapped_column(BigInteger, nullable=False)
    resolved_by_result_id: Mapped[int | None] = mapped_column(
        BigInteger, nullable=True
    )
    status: Mapped[str] = mapped_column(
        String(20),
        nullable=False,
        default="open",
        server_default=text("'open'"),
    )
    started_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False
    )
    detected_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False
    )
    resolved_at: Mapped[datetime | None] = mapped_column(
        DateTime(timezone=True), nullable=True
    )

    events: Mapped[list["IncidentEvent"]] = relationship(
        back_populates="incident"
    )


class IncidentEvent(Base):
    """An automatic opened or resolved event for an incident."""

    __tablename__ = "incident_events"
    __table_args__ = (
        CheckConstraint(
            "event_type IN ('opened', 'resolved')",
            name="ck_incident_events_event_type",
        ),
        UniqueConstraint(
            "incident_id", "event_type", name="uq_incident_events_incident_id_event_type"
        ),
        Index(
            "ix_incident_events_incident_id_event_at_event_id",
            "incident_id",
            "event_at",
            "event_id",
        ),
    )

    event_id: Mapped[int] = mapped_column(BigInteger, Identity(), primary_key=True)
    incident_id: Mapped[int] = mapped_column(
        BigInteger,
        ForeignKey("incidents.incident_id", ondelete="RESTRICT"),
        nullable=False,
    )
    result_id: Mapped[int] = mapped_column(
        BigInteger,
        ForeignKey("check_results.result_id", ondelete="RESTRICT"),
        nullable=False,
    )
    event_type: Mapped[str] = mapped_column(String(30), nullable=False)
    event_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, server_default=func.now()
    )
    description: Mapped[str | None] = mapped_column(Text, nullable=True)

    incident: Mapped["Incident"] = relationship(back_populates="events")
