import { keepPreviousData, queryOptions, useMutation, useQueryClient } from '@tanstack/react-query'

import { api, type CheckFilters, type IncidentFilters, type Paging, type ServiceFilters } from '.'
import type { LogStatus, Service, TimeRange } from './types'

/** Monitoring results change by themselves, so these refresh while the page is open. */
const live = { refetchInterval: 60_000, placeholderData: keepPreviousData } as const

/** Every service, for pickers. The list endpoint returns at most 100 at a time. */
async function allServices(signal: AbortSignal) {
  const items: Service[] = []
  for (let page = 1; ; page++) {
    const result = await api.services.list({ page, page_size: 100 }, signal)
    items.push(...result.items)
    if (!result.items.length || items.length >= result.total) return items
  }
}

export const queries = {
  health: () =>
    queryOptions({ queryKey: ['health'], queryFn: ({ signal }) => api.system.health(signal), refetchInterval: 60_000 }),
  groups: () => queryOptions({ queryKey: ['groups'], queryFn: ({ signal }) => api.groups.list(signal) }),
  targets: () => queryOptions({ queryKey: ['targets'], queryFn: ({ signal }) => api.targets.list(signal) }),
  allServices: () => queryOptions({ queryKey: ['services', 'all'], queryFn: ({ signal }) => allServices(signal) }),
  services: (filters: ServiceFilters) =>
    queryOptions({
      queryKey: ['services', 'list', filters],
      queryFn: ({ signal }) => api.services.list(filters, signal),
      ...live,
    }),
  service: (id: number) =>
    queryOptions({
      queryKey: ['services', id],
      queryFn: ({ signal }) => api.services.get(id, signal),
      refetchInterval: 60_000,
    }),
  monitorConfig: (id: number) =>
    queryOptions({ queryKey: ['monitor-config', id], queryFn: ({ signal }) => api.monitoring.getConfig(id, signal) }),
  checks: (filters: CheckFilters) =>
    queryOptions({
      queryKey: ['checks', filters],
      queryFn: ({ signal }) => api.monitoring.checks(filters, signal),
      ...live,
    }),
  incidents: (filters: IncidentFilters) =>
    queryOptions({
      queryKey: ['incidents', 'list', filters],
      queryFn: ({ signal }) => api.incidents.list(filters, signal),
      ...live,
    }),
  incident: (id: number) =>
    queryOptions({
      queryKey: ['incidents', id],
      queryFn: ({ signal }) => api.incidents.get(id, signal),
      refetchInterval: 60_000,
    }),
  maintenance: (filters: Paging & { service_id?: number }) =>
    queryOptions({
      queryKey: ['maintenance', filters],
      queryFn: ({ signal }) => api.maintenance.list(filters, signal),
      ...live,
    }),
  channels: () => queryOptions({ queryKey: ['channels'], queryFn: ({ signal }) => api.notifications.channels(signal) }),
  rules: () => queryOptions({ queryKey: ['rules'], queryFn: ({ signal }) => api.notifications.rules(signal) }),
  logs: (filters: Paging & { status?: LogStatus }) =>
    queryOptions({
      queryKey: ['logs', filters],
      queryFn: ({ signal }) => api.notifications.logs(filters, signal),
      ...live,
    }),
  summary: (range: TimeRange) =>
    queryOptions({
      queryKey: ['analytics', 'summary', range],
      queryFn: ({ signal }) => api.analytics.summary(range, signal),
      ...live,
    }),
  timeseries: (range: TimeRange, serviceId?: number) =>
    queryOptions({
      queryKey: ['analytics', 'timeseries', range, serviceId],
      queryFn: ({ signal }) => api.analytics.timeseries(range, serviceId, signal),
      ...live,
    }),
  serviceStats: (range: TimeRange) =>
    queryOptions({
      queryKey: ['analytics', 'services', range],
      queryFn: ({ signal }) => api.analytics.services(range, signal),
      ...live,
    }),
  incidentStats: (range: TimeRange) =>
    queryOptions({
      queryKey: ['analytics', 'incidents', range],
      queryFn: ({ signal }) => api.analytics.incidents(range, signal),
      ...live,
    }),
}

interface SaveOptions<TOutput> {
  onSuccess?: (result: TOutput) => void
  onError?: (error: unknown) => void
}

/** A write. Names, statuses and totals appear on many pages, so all lists refresh after it. */
export function useSave<TInput, TOutput>(
  mutationFn: (input: TInput) => Promise<TOutput>,
  options: SaveOptions<TOutput> = {},
) {
  const client = useQueryClient()
  return useMutation({
    mutationFn,
    onSuccess: (result) => {
      void client.invalidateQueries({ predicate: ({ queryKey }) => queryKey[0] !== 'me' })
      options.onSuccess?.(result)
    },
    onError: options.onError,
  })
}
