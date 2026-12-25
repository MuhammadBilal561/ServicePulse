# ServicePulse API contract (proposal)

**Status: proposed by the frontend. None of the endpoints in sections 2 to 9 exist in the backend yet.**

When this was written the backend served only `GET /health` and `GET /health/db`.
The frontend is built against the shapes below. Field names, enums and limits come
from the SQLAlchemy models in `backend/app/models`. Anything that the models do not
decide is listed under [Open decisions](#10-open-decisions).

If the backend needs a different shape, change it here first. On the frontend only
`frontend/src/api` and `frontend/src/mocks` should then need edits.

## 1. Conventions

| Topic | Rule |
|---|---|
| Base path | `/api/v1` |
| Format | JSON, `snake_case`, same names as the database columns |
| Dates | ISO 8601 in UTC, for example `2026-01-31T09:30:00Z` |
| Auth | `Authorization: Bearer <token>` on everything except register and login |
| Ownership | Users only see rows that they own through `service_groups.user_id` or `notification_channels.user_id`. A row owned by someone else returns `404`. |
| Deleting | Foreign keys are `RESTRICT`, so nothing is deleted. Rows are switched off with `is_active` or `is_enabled`. |

**Paged lists** take `page` (from 1) and `page_size` (1 to 100, default 20) and return:

```json
{ "items": [], "total": 0, "page": 1, "page_size": 20 }
```

**Errors** use the FastAPI format. `detail` is a string, or a list for a `422`:

```json
{ "detail": "A service with this name already exists in the group." }
```

```json
{ "detail": [{ "loc": ["body", "timeout_seconds"], "msg": "Must not exceed the interval", "type": "value_error" }] }
```

| Status | Meaning for the frontend |
|---|---|
| `401` | Signs the user out and returns them to the login page (except on login itself) |
| `403` | "You don't have access" message |
| `404` | Not found message |
| `409` | Unique rule broken, shown on the form |
| `422` | Matched to form fields through the last item of `loc` |

## 2. Authentication

| Method | Path | Body | Success |
|---|---|---|---|
| POST | `/auth/register` | `name`, `email`, `password` | `201` User |
| POST | `/auth/login` | `email`, `password` | `200` Session |
| GET | `/auth/me` | none | `200` User |

```json
{
  "access_token": "…",
  "token_type": "bearer",
  "expires_in": 3600,
  "user": { "user_id": 1, "name": "Sample User", "email": "user@example.com", "role": "user", "is_active": true, "created_at": "2026-01-01T00:00:00Z" }
}
```

`password_hash` must never be returned. Email is unique ignoring case (`409` on
register). Wrong credentials return `401`. Logout only discards the token in the browser.

## 3. Groups and targets

| Method | Path | Body | Success |
|---|---|---|---|
| GET | `/service-groups` | none | `200` ServiceGroup[] |
| POST | `/service-groups` | `name`, `description?` | `201` ServiceGroup |
| PATCH | `/service-groups/{group_id}` | any of `name`, `description`, `is_active` | `200` ServiceGroup |
| GET | `/targets` | none | `200` Target[] |

ServiceGroup is the table row plus `service_count`. A Target is one approved
simulator target: `{ "target_key": "shop-api", "label": "Shop API", "description": "…" }`.
`services.target_key` is not a URL, so the form needs this list.

## 4. Services

| Method | Path | Body or query | Success |
|---|---|---|---|
| GET | `/services` | `search`, `group_id`, `status`, `is_active`, paging | `200` Page of Service |
| POST | `/services` | `group_id`, `name`, `description?`, `target_key` | `201` Service |
| GET | `/services/{service_id}` | none | `200` Service |
| PATCH | `/services/{service_id}` | any of the create fields, `is_active` | `200` Service |

Service is the table row plus three computed fields:

```json
{
  "service_id": 1, "group_id": 1, "name": "Shop API", "description": null,
  "target_key": "shop-api", "is_active": true,
  "created_at": "2026-01-01T00:00:00Z", "updated_at": "2026-01-01T00:00:00Z",
  "group_name": "Storefront",
  "current_status": "healthy",
  "last_check": { "…": "CheckResult or null" }
}
```

`current_status` is the first rule that matches:

1. `paused`: the service is inactive or its monitoring is disabled.
2. `maintenance`: an active maintenance window covers the current time.
3. `unknown`: there is no check outside maintenance yet.
4. `healthy` or `failing`: the result of the latest check outside maintenance.

Creating a service also creates its `monitor_configs` row with the defaults (60 s, 10 s, enabled).

## 5. Monitoring

| Method | Path | Body or query | Success |
|---|---|---|---|
| GET | `/services/{service_id}/monitor-config` | none | `200` MonitorConfig |
| PUT | `/services/{service_id}/monitor-config` | `interval_seconds`, `timeout_seconds`, `is_enabled` | `200` MonitorConfig |
| GET | `/checks` | `service_id`, `outcome`, `from`, `to`, paging | `200` Page of CheckResult |

Both numbers are whole and above 0, and `timeout_seconds <= interval_seconds`.

CheckResult is the table row plus `service_name`, newest first. `outcome` is one of:

- `success`: `is_success` and not `is_maintenance`
- `failure`: not `is_success` and not `is_maintenance`
- `maintenance`: `is_maintenance`, whatever the result

## 6. Incidents (read only)

| Method | Path | Query | Success |
|---|---|---|---|
| GET | `/incidents` | `status` (`open`, `resolved`), `service_id`, paging | `200` Page of Incident |
| GET | `/incidents/{incident_id}` | none | `200` Incident plus `events` |

Incident is the table row plus `service_name`, newest `started_at` first. `events` holds
the `incident_events` rows, oldest first. The model only allows automatic `opened` and
`resolved` events, so there is no endpoint to open, acknowledge or resolve one.

## 7. Maintenance windows

| Method | Path | Body or query | Success |
|---|---|---|---|
| GET | `/maintenance-windows` | `service_id`, paging | `200` Page of MaintenanceWindow |
| POST | `/maintenance-windows` | `service_id`, `name`, `description?`, `starts_at`, `ends_at` | `201` MaintenanceWindow |
| PATCH | `/maintenance-windows/{maintenance_window_id}` | any create field except `service_id`, `is_active` | `200` MaintenanceWindow |

MaintenanceWindow is the table row plus `service_name`, newest `starts_at` first.
`starts_at < ends_at`. The frontend works out scheduled, in progress, finished and cancelled.

## 8. Notifications

| Method | Path | Body or query | Success |
|---|---|---|---|
| GET | `/notification-channels` | none | `200` NotificationChannel[] |
| POST | `/notification-channels` | `name`, `channel_type`, `config` | `201` NotificationChannel |
| PATCH | `/notification-channels/{channel_id}` | any of `name`, `config`, `is_active` | `200` NotificationChannel |
| GET | `/notification-rules` | none | `200` NotificationRule[] |
| POST | `/notification-rules` | `service_id`, `channel_id`, `event_type` | `201` NotificationRule |
| PATCH | `/notification-rules/{rule_id}` | `is_enabled` | `200` NotificationRule |
| GET | `/notification-logs` | `status` (`pending`, `sent`, `failed`), paging | `200` Page of NotificationLog |

- `config` is `{ "address": "…" }` for `email` and `{ "url": "https://…" }` for `webhook`.
  It must not hold secrets, as the model says.
- A rule adds `service_name` and `channel_name`. The same service, channel and event
  twice returns `409`. The channel and the service must belong to the same user.
- A log adds `service_name` and `channel_name`, newest `created_at` first.

## 9. Analytics

All take `range` (`24h`, `7d` or `30d`). Points are hourly for `24h` and daily
otherwise, a day being a UTC day. Periods without checks are included, so there are no gaps.
Percentages run from 0 to 100, and are `null` when there were no checks to count.

| Method | Path | Success |
|---|---|---|
| GET | `/analytics/summary` | `200` Summary |
| GET | `/analytics/timeseries` (optional `service_id`) | `200` `{ "bucket": "hour" or "day", "points": Point[] }` |
| GET | `/analytics/services` | `200` ServiceStats[] |
| GET | `/analytics/incidents` | `200` IncidentStats |

```json
{
  "Summary": { "total_services": 8, "healthy": 5, "failing": 1, "maintenance": 1, "paused": 1, "unknown": 0, "open_incidents": 1, "availability_pct": 99.1, "avg_response_ms": 210, "p95_response_ms": 480, "total_checks": 640, "failed_checks": 6 },
  "Point": { "bucket_start": "2026-01-01T00:00:00Z", "success": 90, "failure": 2, "maintenance": 4, "availability_pct": 97.8, "avg_response_ms": 205, "p95_response_ms": 460 },
  "ServiceStats": { "service_id": 1, "service_name": "Shop API", "group_name": "Storefront", "availability_pct": 99.1, "avg_response_ms": 210, "p95_response_ms": 480, "total_checks": 96, "failed_checks": 1, "incident_count": 0 },
  "IncidentStats": { "opened": 4, "resolved": 3, "open_now": 1, "mean_time_to_resolve_seconds": 5400, "points": [{ "bucket_start": "2026-01-01T00:00:00Z", "opened": 1, "resolved": 1 }] }
}
```

`total_services` counts every service, paused ones included. Availability is
`success / (success + failure)`. Response times use successful checks only. Both leave
out maintenance checks.

## 10. Open decisions

These are assumptions for the backend developer to confirm:

1. **Login:** a bearer token kept in `sessionStorage`. HttpOnly cookies would be safer
   against script injection, and would need CSRF protection.
2. **CORS:** the backend has no CORS setup. In development Vite proxies `/api` and
   `/health`. In production use the same origin, or allow the frontend origin.
3. **Availability** leaves out maintenance checks.
4. **Incident threshold:** how many failures in a row open an incident. The demo data
   uses 3. The frontend does not depend on the number.
5. **Deactivating a group** does not change its services. It only stops new ones being added.
6. **Targets:** where the approved list comes from, as there is no table for it.
