/** Shapes from docs/api-contract.md. Field names match the database columns. */

export interface Page<T> {
  items: T[]
  total: number
  page: number
  page_size: number
}

export interface User {
  user_id: number
  name: string
  email: string
  role: 'admin' | 'user'
  is_active: boolean
  created_at: string
}

export interface Session {
  access_token: string
  token_type: 'bearer'
  expires_in: number
  user: User
}

export interface ServiceGroup {
  group_id: number
  name: string
  description: string | null
  is_active: boolean
  service_count: number
  created_at: string
  updated_at: string
}

export interface Target {
  target_key: string
  label: string
  description: string | null
}

export type ServiceStatus = 'healthy' | 'failing' | 'maintenance' | 'paused' | 'unknown'

export interface CheckResult {
  result_id: number
  service_id: number
  service_name: string
  checked_at: string
  response_time_ms: number | null
  http_status_code: number | null
  is_success: boolean
  is_maintenance: boolean
  error_message: string | null
}

export type CheckOutcome = 'success' | 'failure' | 'maintenance'

export interface Service {
  service_id: number
  group_id: number
  group_name: string
  name: string
  description: string | null
  target_key: string
  is_active: boolean
  current_status: ServiceStatus
  last_check: CheckResult | null
  created_at: string
  updated_at: string
}

export interface MonitorConfig {
  config_id: number
  service_id: number
  interval_seconds: number
  timeout_seconds: number
  is_enabled: boolean
  created_at: string
  updated_at: string
}

export type IncidentStatus = 'open' | 'resolved'
export type EventType = 'opened' | 'resolved'

export interface Incident {
  incident_id: number
  service_id: number
  service_name: string
  first_failure_result_id: number
  opened_by_result_id: number
  resolved_by_result_id: number | null
  status: IncidentStatus
  started_at: string
  detected_at: string
  resolved_at: string | null
}

export interface IncidentEvent {
  event_id: number
  incident_id: number
  result_id: number
  event_type: EventType
  event_at: string
  description: string | null
}

export interface IncidentDetail extends Incident {
  events: IncidentEvent[]
}

export interface MaintenanceWindow {
  maintenance_window_id: number
  service_id: number
  service_name: string
  name: string
  description: string | null
  starts_at: string
  ends_at: string
  is_active: boolean
  created_at: string
  updated_at: string
}

export type ChannelType = 'email' | 'webhook'

export interface NotificationChannel {
  channel_id: number
  name: string
  channel_type: ChannelType
  config: { address?: string; url?: string }
  is_active: boolean
  created_at: string
  updated_at: string
}

export interface NotificationRule {
  rule_id: number
  service_id: number
  service_name: string
  channel_id: number
  channel_name: string
  event_type: EventType
  is_enabled: boolean
  created_at: string
  updated_at: string
}

export type LogStatus = 'pending' | 'sent' | 'failed'

export interface NotificationLog {
  log_id: number
  rule_id: number
  incident_id: number
  service_name: string
  channel_name: string
  event_type: EventType
  status: LogStatus
  attempts_count: number
  last_attempt_at: string | null
  next_attempt_at: string | null
  sent_at: string | null
  error_message: string | null
  created_at: string
}

export type TimeRange = '24h' | '7d' | '30d'

export interface AnalyticsSummary {
  total_services: number
  healthy: number
  failing: number
  maintenance: number
  paused: number
  unknown: number
  open_incidents: number
  availability_pct: number | null
  avg_response_ms: number | null
  p95_response_ms: number | null
  total_checks: number
  failed_checks: number
}

export interface TimeseriesPoint {
  bucket_start: string
  success: number
  failure: number
  maintenance: number
  availability_pct: number | null
  avg_response_ms: number | null
  p95_response_ms: number | null
}

export interface Timeseries {
  bucket: 'hour' | 'day'
  points: TimeseriesPoint[]
}

export interface ServiceStats {
  service_id: number
  service_name: string
  group_name: string
  availability_pct: number | null
  avg_response_ms: number | null
  p95_response_ms: number | null
  total_checks: number
  failed_checks: number
  incident_count: number
}

export interface IncidentStats {
  opened: number
  resolved: number
  open_now: number
  mean_time_to_resolve_seconds: number | null
  points: { bucket_start: string; opened: number; resolved: number }[]
}
