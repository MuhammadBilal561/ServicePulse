"""SQLAlchemy models for ServicePulse.

Importing this package registers all models with ``Base.metadata`` so that
Alembic autogenerate can see every table.
"""

from app.models.incident import Incident, IncidentEvent
from app.models.maintenance import MaintenanceWindow
from app.models.monitoring import CheckResult, MonitorConfig, MonitoringJob
from app.models.notification import (
    NotificationChannel,
    NotificationLog,
    NotificationRule,
)
from app.models.service import Service, ServiceGroup
from app.models.user import User

__all__ = [
    "User",
    "ServiceGroup",
    "Service",
    "MonitorConfig",
    "MonitoringJob",
    "CheckResult",
    "Incident",
    "IncidentEvent",
    "MaintenanceWindow",
    "NotificationChannel",
    "NotificationRule",
    "NotificationLog",
]
