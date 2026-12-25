from datetime import datetime

from sqlalchemy import (
    BigInteger,
    Boolean,
    CheckConstraint,
    DateTime,
    ForeignKey,
    Identity,
    Index,
    Integer,
    String,
    Text,
    UniqueConstraint,
    func,
    text,
)
from sqlalchemy.dialects.postgresql import JSONB
from sqlalchemy.orm import Mapped, mapped_column

from app.db.base import Base


class NotificationChannel(Base):
    """A notification destination owned by one user."""

    __tablename__ = "notification_channels"
    __table_args__ = (
        CheckConstraint(
            "channel_type IN ('email', 'webhook')",
            name="ck_notification_channels_channel_type",
        ),
        CheckConstraint(
            "jsonb_typeof(config) = 'object'",
            name="ck_notification_channels_config_object",
        ),
        Index("ix_notification_channels_user_id", "user_id"),
    )

    channel_id: Mapped[int] = mapped_column(
        BigInteger, Identity(), primary_key=True
    )
    user_id: Mapped[int] = mapped_column(
        BigInteger,
        ForeignKey("users.user_id", ondelete="RESTRICT"),
        nullable=False,
    )
    name: Mapped[str] = mapped_column(String(100), nullable=False)
    channel_type: Mapped[str] = mapped_column(String(20), nullable=False)
    # Store only non-secret configuration here. Do not store plaintext
    # webhook credentials or secrets in this column.
    config: Mapped[dict] = mapped_column(JSONB, nullable=False)
    is_active: Mapped[bool] = mapped_column(
        Boolean, nullable=False, default=True, server_default=text("true")
    )
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, server_default=func.now()
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, server_default=func.now()
    )


class NotificationRule(Base):
    """Links a service to a channel for one incident event type.

    Ownership rule (not enforced by the foreign keys on this table): the
    channel must belong to the same user who owns the service through
    service_groups. See the model report for how to enforce this later.
    """

    __tablename__ = "notification_rules"
    __table_args__ = (
        CheckConstraint(
            "event_type IN ('opened', 'resolved')",
            name="ck_notification_rules_event_type",
        ),
        UniqueConstraint(
            "service_id",
            "channel_id",
            "event_type",
            name="uq_notification_rules_service_id_channel_id_event_type",
        ),
        Index("ix_notification_rules_service_id", "service_id"),
    )

    rule_id: Mapped[int] = mapped_column(BigInteger, Identity(), primary_key=True)
    service_id: Mapped[int] = mapped_column(
        BigInteger,
        ForeignKey("services.service_id", ondelete="RESTRICT"),
        nullable=False,
    )
    channel_id: Mapped[int] = mapped_column(
        BigInteger,
        ForeignKey("notification_channels.channel_id", ondelete="RESTRICT"),
        nullable=False,
    )
    event_type: Mapped[str] = mapped_column(String(20), nullable=False)
    is_enabled: Mapped[bool] = mapped_column(
        Boolean, nullable=False, default=True, server_default=text("true")
    )
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, server_default=func.now()
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, server_default=func.now()
    )


class NotificationLog(Base):
    """One notification to send for one rule, incident, and event type.

    Retries update this row. Do not create a new row for each attempt.
    """

    __tablename__ = "notification_logs"
    __table_args__ = (
        CheckConstraint(
            "event_type IN ('opened', 'resolved')",
            name="ck_notification_logs_event_type",
        ),
        CheckConstraint(
            "status IN ('pending', 'sent', 'failed')",
            name="ck_notification_logs_status",
        ),
        CheckConstraint(
            "attempts_count >= 0",
            name="ck_notification_logs_attempts_count_non_negative",
        ),
        CheckConstraint(
            "(status = 'sent' AND sent_at IS NOT NULL) OR "
            "(status IN ('pending', 'failed') AND sent_at IS NULL)",
            name="ck_notification_logs_sent_at_state",
        ),
        UniqueConstraint(
            "rule_id",
            "incident_id",
            "event_type",
            name="uq_notification_logs_rule_id_incident_id_event_type",
        ),
        Index(
            "ix_notification_logs_status_next_attempt_at",
            "status",
            "next_attempt_at",
        ),
    )

    log_id: Mapped[int] = mapped_column(BigInteger, Identity(), primary_key=True)
    rule_id: Mapped[int] = mapped_column(
        BigInteger,
        ForeignKey("notification_rules.rule_id", ondelete="RESTRICT"),
        nullable=False,
    )
    incident_id: Mapped[int] = mapped_column(
        BigInteger,
        ForeignKey("incidents.incident_id", ondelete="RESTRICT"),
        nullable=False,
    )
    event_type: Mapped[str] = mapped_column(String(20), nullable=False)
    status: Mapped[str] = mapped_column(
        String(20),
        nullable=False,
        default="pending",
        server_default=text("'pending'"),
    )
    attempts_count: Mapped[int] = mapped_column(
        Integer, nullable=False, default=0, server_default=text("0")
    )
    last_attempt_at: Mapped[datetime | None] = mapped_column(
        DateTime(timezone=True), nullable=True
    )
    next_attempt_at: Mapped[datetime | None] = mapped_column(
        DateTime(timezone=True), nullable=True
    )
    sent_at: Mapped[datetime | None] = mapped_column(
        DateTime(timezone=True), nullable=True
    )
    error_message: Mapped[str | None] = mapped_column(Text, nullable=True)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, server_default=func.now()
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, server_default=func.now()
    )
