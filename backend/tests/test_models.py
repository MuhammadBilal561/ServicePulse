import os

# Tests do not use a real database. Set a local URL with no credentials
# before importing the models so settings validation passes.
os.environ.setdefault(
    "DATABASE_URL", "postgresql+psycopg://servicepulse@localhost:5432/servicepulse"
)

import sqlalchemy as sa  # noqa: E402
from sqlalchemy.dialects.postgresql import JSONB  # noqa: E402

from app.db.base import Base  # noqa: E402
import app.models  # noqa: E402,F401

EXPECTED_TABLES = {
    "users",
    "service_groups",
    "services",
    "monitor_configs",
    "monitoring_jobs",
    "check_results",
    "incidents",
    "incident_events",
    "maintenance_windows",
    "notification_channels",
    "notification_rules",
    "notification_logs",
}

EXPECTED_COLUMNS = {
    "users": {
        "user_id", "name", "email", "password_hash", "role",
        "is_active", "created_at", "updated_at",
    },
    "service_groups": {
        "group_id", "user_id", "name", "description",
        "is_active", "created_at", "updated_at",
    },
    "services": {
        "service_id", "group_id", "name", "description", "target_key",
        "is_active", "created_at", "updated_at",
    },
    "monitor_configs": {
        "config_id", "service_id", "interval_seconds", "timeout_seconds",
        "is_enabled", "created_at", "updated_at",
    },
    "monitoring_jobs": {
        "job_id", "service_id", "next_run_at", "last_run_at",
        "locked_by", "locked_until", "created_at", "updated_at",
    },
    "check_results": {
        "result_id", "service_id", "checked_at", "response_time_ms",
        "http_status_code", "is_success", "is_maintenance", "error_message",
    },
    "incidents": {
        "incident_id", "service_id", "first_failure_result_id",
        "opened_by_result_id", "resolved_by_result_id", "status",
        "started_at", "detected_at", "resolved_at",
    },
    "incident_events": {
        "event_id", "incident_id", "result_id", "event_type",
        "event_at", "description",
    },
    "maintenance_windows": {
        "maintenance_window_id", "service_id", "name", "description",
        "starts_at", "ends_at", "is_active", "created_at", "updated_at",
    },
    "notification_channels": {
        "channel_id", "user_id", "name", "channel_type", "config",
        "is_active", "created_at", "updated_at",
    },
    "notification_rules": {
        "rule_id", "service_id", "channel_id", "event_type",
        "is_enabled", "created_at", "updated_at",
    },
    "notification_logs": {
        "log_id", "rule_id", "incident_id", "event_type", "status",
        "attempts_count", "last_attempt_at", "next_attempt_at", "sent_at",
        "error_message", "created_at", "updated_at",
    },
}

EXPECTED_PRIMARY_KEYS = {
    "users": "user_id",
    "service_groups": "group_id",
    "services": "service_id",
    "monitor_configs": "config_id",
    "monitoring_jobs": "job_id",
    "check_results": "result_id",
    "incidents": "incident_id",
    "incident_events": "event_id",
    "maintenance_windows": "maintenance_window_id",
    "notification_channels": "channel_id",
    "notification_rules": "rule_id",
    "notification_logs": "log_id",
}

EXPECTED_FOREIGN_KEYS = {
    "service_groups": {("user_id", "users", "user_id")},
    "services": {("group_id", "service_groups", "group_id")},
    "monitor_configs": {("service_id", "services", "service_id")},
    "monitoring_jobs": {("service_id", "services", "service_id")},
    "check_results": {("service_id", "services", "service_id")},
    "incidents": {("service_id", "services", "service_id")},
    "incident_events": {
        ("incident_id", "incidents", "incident_id"),
        ("result_id", "check_results", "result_id"),
    },
    "maintenance_windows": {("service_id", "services", "service_id")},
    "notification_channels": {("user_id", "users", "user_id")},
    "notification_rules": {
        ("service_id", "services", "service_id"),
        ("channel_id", "notification_channels", "channel_id"),
    },
    "notification_logs": {
        ("rule_id", "notification_rules", "rule_id"),
        ("incident_id", "incidents", "incident_id"),
    },
}


def _table(name: str):
    return Base.metadata.tables[name]


def _check_names(table_name: str) -> set[str]:
    table = _table(table_name)
    return {
        constraint.name
        for constraint in table.constraints
        if isinstance(constraint, sa.CheckConstraint)
    }


def _unique_column_sets(table_name: str) -> set[tuple[str, ...]]:
    table = _table(table_name)
    return {
        tuple(column.name for column in constraint.columns)
        for constraint in table.constraints
        if isinstance(constraint, sa.UniqueConstraint)
    }


def _index_by_name(table_name: str, name: str):
    table = _table(table_name)
    for index in table.indexes:
        if index.name == name:
            return index
    raise AssertionError(f"Index {name} not found on {table_name}")


def test_all_expected_tables_registered():
    assert set(Base.metadata.tables) == EXPECTED_TABLES
    assert len(Base.metadata.tables) == 12


def test_columns_match_agreed_schema():
    for table_name, expected in EXPECTED_COLUMNS.items():
        actual = {column.name for column in _table(table_name).columns}
        assert actual == expected, table_name


def test_primary_keys_are_bigint_identity():
    for table_name, pk_column in EXPECTED_PRIMARY_KEYS.items():
        table = _table(table_name)
        primary_key = list(table.primary_key.columns)
        assert [column.name for column in primary_key] == [pk_column]
        column = primary_key[0]
        assert isinstance(column.type, sa.BigInteger), table_name
        assert column.identity is not None, table_name


def test_timezone_aware_timestamps():
    expected_timestamptz_columns = {
        "created_at", "updated_at", "checked_at", "event_at",
        "started_at", "detected_at", "resolved_at", "starts_at", "ends_at",
        "next_run_at", "last_run_at", "locked_until", "last_attempt_at",
        "next_attempt_at", "sent_at",
    }
    for table in Base.metadata.tables.values():
        for column in table.columns:
            if column.name in expected_timestamptz_columns:
                assert isinstance(column.type, sa.DateTime), (table.name, column.name)
                assert column.type.timezone is True, (table.name, column.name)


def test_single_column_foreign_keys():
    for table_name, expected in EXPECTED_FOREIGN_KEYS.items():
        table = _table(table_name)
        actual = {
            (
                constraint.column_keys[0],
                constraint.referred_table.name,
                constraint.elements[0].column.name,
            )
            for constraint in table.foreign_key_constraints
            if len(constraint.column_keys) == 1
        }
        assert actual == expected, table_name
        for constraint in table.foreign_key_constraints:
            assert constraint.ondelete == "RESTRICT", (
                table_name,
                constraint.name,
            )


def test_incident_composite_foreign_keys():
    table = _table("incidents")
    composite = [
        constraint
        for constraint in table.foreign_key_constraints
        if len(constraint.column_keys) > 1
    ]
    actual = {
        (constraint.name, tuple(constraint.column_keys))
        for constraint in composite
    }
    assert actual == {
        (
            "fk_incidents_service_first_failure_result",
            ("service_id", "first_failure_result_id"),
        ),
        (
            "fk_incidents_service_opened_by_result",
            ("service_id", "opened_by_result_id"),
        ),
        (
            "fk_incidents_service_resolved_by_result",
            ("service_id", "resolved_by_result_id"),
        ),
    }
    for constraint in composite:
        referred = constraint.referred_table
        assert referred.name == "check_results"
        assert [
            element.column.name for element in constraint.elements
        ] == ["service_id", "result_id"]
        assert constraint.ondelete == "RESTRICT"


def test_unique_constraints():
    assert _unique_column_sets("service_groups") == {("user_id", "name")}
    assert _unique_column_sets("services") == {("group_id", "name")}
    assert _unique_column_sets("monitor_configs") == {("service_id",)}
    assert _unique_column_sets("monitoring_jobs") == {("service_id",)}
    assert _unique_column_sets("check_results") == {("service_id", "result_id")}
    assert _unique_column_sets("incident_events") == {("incident_id", "event_type")}
    assert _unique_column_sets("notification_rules") == {
        ("service_id", "channel_id", "event_type")
    }
    assert _unique_column_sets("notification_logs") == {
        ("rule_id", "incident_id", "event_type")
    }
    for table_name in ("service_groups", "services", "incident_events", "notification_rules"):
        table = _table(table_name)
        for constraint in table.constraints:
            if isinstance(constraint, sa.UniqueConstraint):
                assert constraint.name, table_name


def test_lower_email_functional_unique_index():
    index = _index_by_name("users", "ux_users_lower_email")
    assert index.unique is True
    assert len(index.expressions) == 1
    expression = index.expressions[0]
    assert str(expression) == "lower(email)"
    ddl = str(sa.schema.CreateIndex(index).compile(dialect=sa.dialects.postgresql.dialect()))
    assert "CREATE UNIQUE INDEX ux_users_lower_email ON users (lower(email))" in ddl


def test_partial_unique_open_incident_index():
    index = _index_by_name("incidents", "ux_incidents_service_id_open")
    assert index.unique is True
    assert [column.name for column in index.columns] == ["service_id"]
    assert str(index.dialect_options["postgresql"]["where"]) == "status = 'open'"
    ddl = str(sa.schema.CreateIndex(index).compile(dialect=sa.dialects.postgresql.dialect()))
    assert "ON incidents (service_id) WHERE status = 'open'" in ddl


def test_expected_indexes_exist():
    assert _index_by_name("service_groups", "ix_service_groups_user_id")
    assert _index_by_name("services", "ix_services_group_id")
    index = _index_by_name(
        "monitoring_jobs", "ix_monitoring_jobs_next_run_at_job_id"
    )
    assert [column.name for column in index.columns] == ["next_run_at", "job_id"]
    index = _index_by_name(
        "check_results", "ix_check_results_service_id_checked_at_result_id"
    )
    assert str(index.expressions[0]) == "check_results.service_id"
    ddl = str(sa.schema.CreateIndex(index).compile(dialect=sa.dialects.postgresql.dialect()))
    assert (
        "ON check_results (service_id, checked_at DESC, result_id DESC)" in ddl
    )
    index = _index_by_name(
        "incident_events", "ix_incident_events_incident_id_event_at_event_id"
    )
    assert [column.name for column in index.columns] == [
        "incident_id", "event_at", "event_id"
    ]
    index = _index_by_name(
        "maintenance_windows",
        "ix_maintenance_windows_service_id_is_active_starts_at",
    )
    assert [column.name for column in index.columns] == [
        "service_id", "is_active", "starts_at"
    ]
    assert _index_by_name("notification_channels", "ix_notification_channels_user_id")
    assert _index_by_name("notification_rules", "ix_notification_rules_service_id")
    index = _index_by_name(
        "notification_logs", "ix_notification_logs_status_next_attempt_at"
    )
    assert [column.name for column in index.columns] == ["status", "next_attempt_at"]


def test_check_constraints_present():
    assert _check_names("users") == {"ck_users_role"}
    assert _check_names("monitor_configs") == {
        "ck_monitor_configs_interval_positive",
        "ck_monitor_configs_timeout_positive",
        "ck_monitor_configs_timeout_lte_interval",
    }
    assert _check_names("monitoring_jobs") == {"ck_monitoring_jobs_lock_pair"}
    assert _check_names("check_results") == {
        "ck_check_results_response_time_non_negative",
        "ck_check_results_http_status_range",
    }
    assert _check_names("incidents") == {
        "ck_incidents_status",
        "ck_incidents_started_at_lte_detected_at",
        "ck_incidents_resolution_state",
    }
    assert _check_names("incident_events") == {"ck_incident_events_event_type"}
    assert _check_names("maintenance_windows") == {
        "ck_maintenance_windows_starts_before_ends"
    }
    assert _check_names("notification_channels") == {
        "ck_notification_channels_channel_type",
        "ck_notification_channels_config_object",
    }
    assert _check_names("notification_rules") == {
        "ck_notification_rules_event_type"
    }
    assert _check_names("notification_logs") == {
        "ck_notification_logs_event_type",
        "ck_notification_logs_status",
        "ck_notification_logs_attempts_count_non_negative",
        "ck_notification_logs_sent_at_state",
    }


def test_notification_config_uses_postgresql_jsonb():
    column = _table("notification_channels").c.config
    assert isinstance(column.type, JSONB)
    assert column.nullable is False


def test_server_defaults_are_set():
    expected = {
        ("users", "role"): "'user'",
        ("users", "is_active"): "true",
        ("users", "created_at"): "now()",
        ("monitor_configs", "interval_seconds"): "60",
        ("monitor_configs", "timeout_seconds"): "10",
        ("check_results", "is_maintenance"): "false",
        ("incidents", "status"): "'open'",
        ("notification_logs", "status"): "'pending'",
        ("notification_logs", "attempts_count"): "0",
    }
    for (table_name, column_name), expected_sql in expected.items():
        column = _table(table_name).c[column_name]
        assert column.server_default is not None, (table_name, column_name)
        assert str(column.server_default.arg) == expected_sql, (
            table_name,
            column_name,
        )
