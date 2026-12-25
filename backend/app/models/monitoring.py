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
    SmallInteger,
    String,
    Text,
    UniqueConstraint,
    desc,
    func,
    text,
)
from sqlalchemy.orm import Mapped, mapped_column

from app.db.base import Base


class MonitorConfig(Base):
    """The single current monitor configuration for a service."""

    __tablename__ = "monitor_configs"
    __table_args__ = (
        UniqueConstraint("service_id", name="uq_monitor_configs_service_id"),
        CheckConstraint(
            "interval_seconds > 0", name="ck_monitor_configs_interval_positive"
        ),
        CheckConstraint(
            "timeout_seconds > 0", name="ck_monitor_configs_timeout_positive"
        ),
        CheckConstraint(
            "timeout_seconds <= interval_seconds",
            name="ck_monitor_configs_timeout_lte_interval",
        ),
    )

    config_id: Mapped[int] = mapped_column(
        BigInteger, Identity(), primary_key=True
    )
    service_id: Mapped[int] = mapped_column(
        BigInteger,
        ForeignKey("services.service_id", ondelete="RESTRICT"),
        nullable=False,
    )
    interval_seconds: Mapped[int] = mapped_column(
        Integer, nullable=False, default=60, server_default=text("60")
    )
    timeout_seconds: Mapped[int] = mapped_column(
        Integer, nullable=False, default=10, server_default=text("10")
    )
    is_enabled: Mapped[bool] = mapped_column(
        Boolean, nullable=False, default=True, server_default=text("true")
    )
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, server_default=func.now()
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, server_default=func.now()
    )


class MonitoringJob(Base):
    """The scheduler row for a service. One job per service."""

    __tablename__ = "monitoring_jobs"
    __table_args__ = (
        UniqueConstraint("service_id", name="uq_monitoring_jobs_service_id"),
        CheckConstraint(
            "(locked_by IS NULL AND locked_until IS NULL) OR "
            "(locked_by IS NOT NULL AND locked_until IS NOT NULL)",
            name="ck_monitoring_jobs_lock_pair",
        ),
        Index("ix_monitoring_jobs_next_run_at_job_id", "next_run_at", "job_id"),
    )

    job_id: Mapped[int] = mapped_column(BigInteger, Identity(), primary_key=True)
    service_id: Mapped[int] = mapped_column(
        BigInteger,
        ForeignKey("services.service_id", ondelete="RESTRICT"),
        nullable=False,
    )
    next_run_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False
    )
    last_run_at: Mapped[datetime | None] = mapped_column(
        DateTime(timezone=True), nullable=True
    )
    locked_by: Mapped[str | None] = mapped_column(String(100), nullable=True)
    locked_until: Mapped[datetime | None] = mapped_column(
        DateTime(timezone=True), nullable=True
    )
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, server_default=func.now()
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, server_default=func.now()
    )


class CheckResult(Base):
    """One stored result of one monitoring check."""

    __tablename__ = "check_results"
    __table_args__ = (
        CheckConstraint(
            "response_time_ms IS NULL OR response_time_ms >= 0",
            name="ck_check_results_response_time_non_negative",
        ),
        CheckConstraint(
            "http_status_code IS NULL OR "
            "(http_status_code BETWEEN 100 AND 599)",
            name="ck_check_results_http_status_range",
        ),
        UniqueConstraint(
            "service_id", "result_id", name="uq_check_results_service_id_result_id"
        ),
        Index(
            "ix_check_results_service_id_checked_at_result_id",
            "service_id",
            desc("checked_at"),
            desc("result_id"),
        ),
    )

    result_id: Mapped[int] = mapped_column(
        BigInteger, Identity(), primary_key=True
    )
    service_id: Mapped[int] = mapped_column(
        BigInteger,
        ForeignKey("services.service_id", ondelete="RESTRICT"),
        nullable=False,
    )
    checked_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, server_default=func.now()
    )
    response_time_ms: Mapped[int | None] = mapped_column(Integer, nullable=True)
    http_status_code: Mapped[int | None] = mapped_column(
        SmallInteger, nullable=True
    )
    is_success: Mapped[bool] = mapped_column(Boolean, nullable=False)
    is_maintenance: Mapped[bool] = mapped_column(
        Boolean, nullable=False, default=False, server_default=text("false")
    )
    error_message: Mapped[str | None] = mapped_column(Text, nullable=True)
