import { request } from './client'
import type {
  AnalyticsSummary,
  ChannelType,
  CheckOutcome,
  CheckResult,
  EventType,
  Incident,
  IncidentDetail,
  IncidentStats,
  IncidentStatus,
  LogStatus,
  MaintenanceWindow,
  MonitorConfig,
  NotificationChannel,
  NotificationLog,
  NotificationRule,
  Page,
  Service,
  ServiceGroup,
  ServiceStats,
  ServiceStatus,
  Session,
  Target,
  TimeRange,
  Timeseries,
  User,
} from './types'

export interface Paging {
  page?: number
  page_size?: number
}

export interface GroupInput {
  name: string
  description: string | null
}

export interface ServiceInput {
  group_id: number
  name: string
  description: string | null
  target_key: string
}

export interface ServiceFilters extends Paging {
  search?: string
  group_id?: number
  status?: ServiceStatus
  is_active?: boolean
}

export interface MonitorConfigInput {
  interval_seconds: number
  timeout_seconds: number
  is_enabled: boolean
}

export interface CheckFilters extends Paging {
  service_id?: number
  outcome?: CheckOutcome
  from?: string
  to?: string
}

export interface IncidentFilters extends Paging {
  status?: IncidentStatus
  service_id?: number
}

export interface MaintenanceInput {
  service_id: number
  name: string
  description: string | null
  starts_at: string
  ends_at: string
}

export interface ChannelInput {
  name: string
  channel_type: ChannelType
  config: NotificationChannel['config']
}

export interface RuleInput {
  service_id: number
  channel_id: number
  event_type: EventType
}

type Signal = AbortSignal | undefined

/** Every backend call the app makes. Components never call fetch or build URLs. */
export const api = {
  system: {
    /** Exists in the backend today. Answers 503 when the database is down. */
    health: (signal?: Signal) => request<{ status: string }>('/health/db', { signal, auth: false, prefix: '' }),
  },
  auth: {
    register: (body: { name: string; email: string; password: string }) =>
      request<User>('/auth/register', { method: 'POST', body, auth: false }),
    login: (body: { email: string; password: string }) =>
      request<Session>('/auth/login', { method: 'POST', body, auth: false }),
    me: (signal?: Signal) => request<User>('/auth/me', { signal }),
  },
  groups: {
    list: (signal?: Signal) => request<ServiceGroup[]>('/service-groups', { signal }),
    create: (body: GroupInput) => request<ServiceGroup>('/service-groups', { method: 'POST', body }),
    update: (id: number, body: Partial<GroupInput & { is_active: boolean }>) =>
      request<ServiceGroup>(`/service-groups/${id}`, { method: 'PATCH', body }),
  },
  targets: {
    list: (signal?: Signal) => request<Target[]>('/targets', { signal }),
  },
  services: {
    list: (filters: ServiceFilters, signal?: Signal) =>
      request<Page<Service>>('/services', { query: { ...filters }, signal }),
    get: (id: number, signal?: Signal) => request<Service>(`/services/${id}`, { signal }),
    create: (body: ServiceInput) => request<Service>('/services', { method: 'POST', body }),
    update: (id: number, body: Partial<ServiceInput & { is_active: boolean }>) =>
      request<Service>(`/services/${id}`, { method: 'PATCH', body }),
  },
  monitoring: {
    getConfig: (serviceId: number, signal?: Signal) =>
      request<MonitorConfig>(`/services/${serviceId}/monitor-config`, { signal }),
    saveConfig: (serviceId: number, body: MonitorConfigInput) =>
      request<MonitorConfig>(`/services/${serviceId}/monitor-config`, { method: 'PUT', body }),
    checks: (filters: CheckFilters, signal?: Signal) =>
      request<Page<CheckResult>>('/checks', { query: { ...filters }, signal }),
  },
  incidents: {
    list: (filters: IncidentFilters, signal?: Signal) =>
      request<Page<Incident>>('/incidents', { query: { ...filters }, signal }),
    get: (id: number, signal?: Signal) => request<IncidentDetail>(`/incidents/${id}`, { signal }),
  },
  maintenance: {
    list: (filters: Paging & { service_id?: number }, signal?: Signal) =>
      request<Page<MaintenanceWindow>>('/maintenance-windows', { query: { ...filters }, signal }),
    create: (body: MaintenanceInput) => request<MaintenanceWindow>('/maintenance-windows', { method: 'POST', body }),
    update: (id: number, body: Partial<Omit<MaintenanceInput, 'service_id'> & { is_active: boolean }>) =>
      request<MaintenanceWindow>(`/maintenance-windows/${id}`, { method: 'PATCH', body }),
  },
  notifications: {
    channels: (signal?: Signal) => request<NotificationChannel[]>('/notification-channels', { signal }),
    createChannel: (body: ChannelInput) =>
      request<NotificationChannel>('/notification-channels', { method: 'POST', body }),
    updateChannel: (id: number, body: Partial<Omit<ChannelInput, 'channel_type'> & { is_active: boolean }>) =>
      request<NotificationChannel>(`/notification-channels/${id}`, { method: 'PATCH', body }),
    rules: (signal?: Signal) => request<NotificationRule[]>('/notification-rules', { signal }),
    createRule: (body: RuleInput) => request<NotificationRule>('/notification-rules', { method: 'POST', body }),
    updateRule: (id: number, body: { is_enabled: boolean }) =>
      request<NotificationRule>(`/notification-rules/${id}`, { method: 'PATCH', body }),
    logs: (filters: Paging & { status?: LogStatus }, signal?: Signal) =>
      request<Page<NotificationLog>>('/notification-logs', { query: { ...filters }, signal }),
  },
  analytics: {
    summary: (range: TimeRange, signal?: Signal) =>
      request<AnalyticsSummary>('/analytics/summary', { query: { range }, signal }),
    timeseries: (range: TimeRange, serviceId?: number, signal?: Signal) =>
      request<Timeseries>('/analytics/timeseries', { query: { range, service_id: serviceId }, signal }),
    services: (range: TimeRange, signal?: Signal) =>
      request<ServiceStats[]>('/analytics/services', { query: { range }, signal }),
    incidents: (range: TimeRange, signal?: Signal) =>
      request<IncidentStats>('/analytics/incidents', { query: { range }, signal }),
  },
}
