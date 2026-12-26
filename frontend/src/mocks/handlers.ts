/** DEMO DATA. Answers the calls in docs/api-contract.md from the in-memory database. */
import { http, HttpResponse, type HttpHandler } from 'msw/http'

import type { CheckResult, Incident, Service, ServiceStatus, TimeRange, TimeseriesPoint, User } from '../api/types'
import { createDb, type Db } from './db'

export const DEMO_AREAS = [
  'auth',
  'services',
  'monitoring',
  'incidents',
  'maintenance',
  'notifications',
  'analytics',
] as const
export type DemoArea = (typeof DEMO_AREAS)[number]

export function parseAreas(value: string | undefined): DemoArea[] {
  if (!value || value.trim() === 'all') return [...DEMO_AREAS]
  const names = value.split(',').map((name) => name.trim())
  return DEMO_AREAS.filter((area) => names.includes(area))
}

let db: Db = createDb()
export const getDb = () => db
export const resetDb = (next: Db = createDb()) => {
  db = next
}

const url = (path: string) => `*/api/v1${path}`
const nowIso = () => new Date().toISOString()
const fail = (status: number, detail: string) => HttpResponse.json({ detail }, { status })
const invalid = (field: string, msg: string) =>
  HttpResponse.json({ detail: [{ loc: ['body', field], msg, type: 'value_error' }] }, { status: 422 })
const notFound = () => fail(404, 'Not found.')
const nextId = (ids: number[]) => Math.max(0, ...ids) + 1

const DAY = 86_400_000
const RANGE_MS: Record<TimeRange, number> = { '24h': DAY, '7d': 7 * DAY, '30d': 30 * DAY }

type Body = Record<string, unknown>
interface Context {
  user: User
  query: URLSearchParams
  id: number
  body: Body
}

function paged<T>(items: T[], query: URLSearchParams) {
  const page = Math.max(1, Number(query.get('page')) || 1)
  const page_size = Math.min(100, Math.max(1, Number(query.get('page_size')) || 20))
  return HttpResponse.json({
    items: items.slice((page - 1) * page_size, page * page_size),
    total: items.length,
    page,
    page_size,
  })
}

const pick = (body: Body, keys: string[]) =>
  Object.fromEntries(keys.filter((key) => key in body).map((key) => [key, body[key]]))

const sameName = (a: string, b: unknown) => a.toLowerCase() === String(b).trim().toLowerCase()

const ownGroups = (user: User) => db.groups.filter((g) => g.user_id === user.user_id)
const ownServices = (user: User) => {
  const ids = new Set(ownGroups(user).map((g) => g.group_id))
  return db.services.filter((s) => ids.has(s.group_id))
}
const serviceName = (id: number) => db.services.find((s) => s.service_id === id)?.name ?? ''
const channelName = (id: number) => db.channels.find((c) => c.channel_id === id)?.name ?? ''
const withService = <T extends { service_id: number }>(row: T) => ({
  ...row,
  service_name: serviceName(row.service_id),
})

function readService(row: Db['services'][number]): Service {
  const config = db.configs.find((c) => c.service_id === row.service_id)
  const last = db.checks.findLast((c) => c.service_id === row.service_id)
  const lastCounted = db.checks.findLast((c) => c.service_id === row.service_id && !c.is_maintenance)
  const now = nowIso()
  const inWindow = db.windows.some(
    (w) => w.service_id === row.service_id && w.is_active && w.starts_at <= now && now < w.ends_at,
  )
  let current_status: ServiceStatus = 'unknown'
  if (!row.is_active || !config?.is_enabled) current_status = 'paused'
  else if (inWindow) current_status = 'maintenance'
  else if (lastCounted) current_status = lastCounted.is_success ? 'healthy' : 'failing'
  return {
    ...row,
    group_name: db.groups.find((g) => g.group_id === row.group_id)?.name ?? '',
    current_status,
    last_check: last ? withService(last) : null,
  }
}

const readGroup = (g: Db['groups'][number]) => ({
  ...g,
  service_count: db.services.filter((s) => s.group_id === g.group_id).length,
})
const readRule = (r: Db['rules'][number]) => ({ ...withService(r), channel_name: channelName(r.channel_id) })

const round = (value: number, digits = 0) => Number(value.toFixed(digits))

function measure(checks: Omit<CheckResult, 'service_name'>[]) {
  const counted = checks.filter((c) => !c.is_maintenance)
  const good = counted.filter((c) => c.is_success)
  const times = good.flatMap((c) => (c.response_time_ms === null ? [] : [c.response_time_ms])).sort((a, b) => a - b)
  return {
    success: good.length,
    failure: counted.length - good.length,
    maintenance: checks.length - counted.length,
    availability_pct: counted.length ? round((good.length / counted.length) * 100, 2) : null,
    avg_response_ms: times.length ? round(times.reduce((a, b) => a + b, 0) / times.length) : null,
    p95_response_ms: times.length ? times[Math.ceil(times.length * 0.95) - 1] : null,
  }
}

function buckets(range: TimeRange) {
  const size = range === '24h' ? 3_600_000 : DAY
  const count = range === '24h' ? 24 : range === '7d' ? 7 : 30
  const last = Math.floor(Date.now() / size) * size
  return Array.from({ length: count }, (_, i) => {
    const start = last - (count - 1 - i) * size
    return { start: new Date(start).toISOString(), end: new Date(start + size).toISOString() }
  })
}

const readRange = (query: URLSearchParams): TimeRange => {
  const value = query.get('range')
  return value === '7d' || value === '30d' ? value : '24h'
}
const sinceIso = (range: TimeRange) => new Date(Date.now() - RANGE_MS[range]).toISOString()

/** Handlers for the chosen areas. Calls to other areas go to the real API. */
export function createHandlers(areas: readonly DemoArea[] = DEMO_AREAS): HttpHandler[] {
  const fakeAuth = areas.includes('auth')

  const currentUser = (request: Request): User | null => {
    // With real sign-in, the token means nothing here, so show the demo user's data.
    if (!fakeAuth) return db.users[0]
    const id = /^Bearer demo-token-(\d+)$/.exec(request.headers.get('Authorization') ?? '')?.[1]
    return db.users.find((u) => u.user_id === Number(id)) ?? null
  }

  const secured =
    (run: (context: Context) => Response) =>
    async ({ request, params }: { request: Request; params: Record<string, unknown> }) => {
      const user = currentUser(request)
      if (!user) return fail(401, 'Not authenticated')
      const body = request.method === 'GET' ? {} : ((await request.json()) as Body)
      return run({ user, query: new URL(request.url).searchParams, id: Number(params.id), body })
    }

  const publicUser = ({ password: _password, ...user }: Db['users'][number]): User => user

  const handlers: Record<DemoArea, HttpHandler[]> = {
    auth: [
      http.post(url('/auth/register'), async ({ request }) => {
        const body = (await request.json()) as { name: string; email: string; password: string }
        if (db.users.some((u) => sameName(u.email, body.email))) {
          return fail(409, 'An account with this email already exists.')
        }
        const user = {
          user_id: nextId(db.users.map((u) => u.user_id)),
          name: body.name,
          email: body.email,
          password: body.password,
          role: 'user' as const,
          is_active: true,
          created_at: nowIso(),
        }
        db.users.push(user)
        return HttpResponse.json(publicUser(user), { status: 201 })
      }),
      http.post(url('/auth/login'), async ({ request }) => {
        const body = (await request.json()) as { email: string; password: string }
        const user = db.users.find((u) => sameName(u.email, body.email) && u.password === body.password)
        if (!user) return fail(401, 'The email or password is not correct.')
        return HttpResponse.json({
          access_token: `demo-token-${user.user_id}`,
          token_type: 'bearer',
          expires_in: 3600,
          user: publicUser(user),
        })
      }),
      http.get(
        url('/auth/me'),
        secured(({ user }) => HttpResponse.json(publicUser(user as Db['users'][number]))),
      ),
    ],

    services: [
      http.get(
        url('/service-groups'),
        secured(({ user }) => HttpResponse.json(ownGroups(user).map(readGroup))),
      ),
      http.post(
        url('/service-groups'),
        secured(({ user, body }) => {
          if (ownGroups(user).some((g) => sameName(g.name, body.name))) {
            return fail(409, 'You already have a group with this name.')
          }
          const now = nowIso()
          const group = {
            group_id: nextId(db.groups.map((g) => g.group_id)),
            user_id: user.user_id,
            name: String(body.name),
            description: (body.description as string) ?? null,
            is_active: true,
            created_at: now,
            updated_at: now,
          }
          db.groups.push(group)
          return HttpResponse.json(readGroup(group), { status: 201 })
        }),
      ),
      http.patch(
        url('/service-groups/:id'),
        secured(({ user, id, body }) => {
          const group = ownGroups(user).find((g) => g.group_id === id)
          if (!group) return notFound()
          if ('name' in body && ownGroups(user).some((g) => g !== group && sameName(g.name, body.name))) {
            return fail(409, 'You already have a group with this name.')
          }
          Object.assign(group, pick(body, ['name', 'description', 'is_active']), { updated_at: nowIso() })
          return HttpResponse.json(readGroup(group))
        }),
      ),
      http.get(
        url('/targets'),
        secured(() => HttpResponse.json(db.targets)),
      ),
      http.get(
        url('/services'),
        secured(({ user, query }) => {
          const search = query.get('search')?.toLowerCase()
          const group = query.get('group_id')
          const status = query.get('status')
          const active = query.get('is_active')
          const items = ownServices(user)
            .map(readService)
            .filter(
              (s) =>
                (!search || s.name.toLowerCase().includes(search) || s.target_key.includes(search)) &&
                (!group || s.group_id === Number(group)) &&
                (!status || s.current_status === status) &&
                (!active || String(s.is_active) === active),
            )
            .sort((a, b) => a.name.localeCompare(b.name))
          return paged(items, query)
        }),
      ),
      http.post(
        url('/services'),
        secured(({ user, body }) => {
          if (!ownGroups(user).some((g) => g.group_id === body.group_id))
            return invalid('group_id', 'Choose one of your groups')
          if (!db.targets.some((t) => t.target_key === body.target_key))
            return invalid('target_key', 'Choose an approved target')
          if (db.services.some((s) => s.group_id === body.group_id && sameName(s.name, body.name))) {
            return fail(409, 'A service with this name already exists in the group.')
          }
          const now = nowIso()
          const service_id = nextId(db.services.map((s) => s.service_id))
          const row = {
            service_id,
            group_id: Number(body.group_id),
            name: String(body.name),
            description: (body.description as string) ?? null,
            target_key: String(body.target_key),
            is_active: true,
            created_at: now,
            updated_at: now,
          }
          db.services.push(row)
          db.configs.push({
            config_id: service_id,
            service_id,
            interval_seconds: 60,
            timeout_seconds: 10,
            is_enabled: true,
            created_at: now,
            updated_at: now,
          })
          return HttpResponse.json(readService(row), { status: 201 })
        }),
      ),
      http.get(
        url('/services/:id'),
        secured(({ user, id }) => {
          const row = ownServices(user).find((s) => s.service_id === id)
          return row ? HttpResponse.json(readService(row)) : notFound()
        }),
      ),
      http.patch(
        url('/services/:id'),
        secured(({ user, id, body }) => {
          const row = ownServices(user).find((s) => s.service_id === id)
          if (!row) return notFound()
          const next = { ...row, ...pick(body, ['group_id', 'name', 'description', 'target_key', 'is_active']) }
          if (db.services.some((s) => s !== row && s.group_id === next.group_id && sameName(s.name, next.name))) {
            return fail(409, 'A service with this name already exists in the group.')
          }
          Object.assign(row, next, { updated_at: nowIso() })
          return HttpResponse.json(readService(row))
        }),
      ),
    ],

    monitoring: [
      http.get(
        url('/services/:id/monitor-config'),
        secured(({ user, id }) => {
          const config =
            ownServices(user).some((s) => s.service_id === id) && db.configs.find((c) => c.service_id === id)
          return config ? HttpResponse.json(config) : notFound()
        }),
      ),
      http.put(
        url('/services/:id/monitor-config'),
        secured(({ user, id, body }) => {
          const config =
            ownServices(user).some((s) => s.service_id === id) && db.configs.find((c) => c.service_id === id)
          if (!config) return notFound()
          if (!(Number(body.interval_seconds) > 0)) return invalid('interval_seconds', 'Must be above 0')
          if (!(Number(body.timeout_seconds) > 0)) return invalid('timeout_seconds', 'Must be above 0')
          if (Number(body.timeout_seconds) > Number(body.interval_seconds)) {
            return invalid('timeout_seconds', 'Must not exceed the interval')
          }
          Object.assign(config, pick(body, ['interval_seconds', 'timeout_seconds', 'is_enabled']), {
            updated_at: nowIso(),
          })
          return HttpResponse.json(config)
        }),
      ),
      http.get(
        url('/checks'),
        secured(({ user, query }) => {
          const own = new Set(ownServices(user).map((s) => s.service_id))
          const service = query.get('service_id')
          const outcome = query.get('outcome')
          const from = query.get('from')
          const to = query.get('to')
          const items = db.checks
            .filter((c) => {
              const actual = c.is_maintenance ? 'maintenance' : c.is_success ? 'success' : 'failure'
              return (
                own.has(c.service_id) &&
                (!service || c.service_id === Number(service)) &&
                (!outcome || actual === outcome) &&
                (!from || c.checked_at >= from) &&
                (!to || c.checked_at <= to)
              )
            })
            .reverse()
            .map(withService)
          return paged(items, query)
        }),
      ),
    ],

    incidents: [
      http.get(
        url('/incidents'),
        secured(({ user, query }) => {
          const own = new Set(ownServices(user).map((s) => s.service_id))
          const status = query.get('status')
          const service = query.get('service_id')
          const items: Incident[] = db.incidents
            .filter(
              (i) =>
                own.has(i.service_id) &&
                (!status || i.status === status) &&
                (!service || i.service_id === Number(service)),
            )
            .map(withService)
            .sort((a, b) => b.started_at.localeCompare(a.started_at))
          return paged(items, query)
        }),
      ),
      http.get(
        url('/incidents/:id'),
        secured(({ user, id }) => {
          const incident = db.incidents.find((i) => i.incident_id === id)
          if (!incident || !ownServices(user).some((s) => s.service_id === incident.service_id)) return notFound()
          return HttpResponse.json({ ...withService(incident), events: db.events.filter((e) => e.incident_id === id) })
        }),
      ),
    ],

    maintenance: [
      http.get(
        url('/maintenance-windows'),
        secured(({ user, query }) => {
          const own = new Set(ownServices(user).map((s) => s.service_id))
          const service = query.get('service_id')
          const items = db.windows
            .filter((w) => own.has(w.service_id) && (!service || w.service_id === Number(service)))
            .map(withService)
            .sort((a, b) => b.starts_at.localeCompare(a.starts_at))
          return paged(items, query)
        }),
      ),
      http.post(
        url('/maintenance-windows'),
        secured(({ user, body }) => {
          if (!ownServices(user).some((s) => s.service_id === body.service_id))
            return invalid('service_id', 'Choose one of your services')
          if (String(body.starts_at) >= String(body.ends_at)) return invalid('ends_at', 'Must be after the start')
          const now = nowIso()
          const row = {
            maintenance_window_id: nextId(db.windows.map((w) => w.maintenance_window_id)),
            service_id: Number(body.service_id),
            name: String(body.name),
            description: (body.description as string) ?? null,
            starts_at: String(body.starts_at),
            ends_at: String(body.ends_at),
            is_active: true,
            created_at: now,
            updated_at: now,
          }
          db.windows.push(row)
          return HttpResponse.json(withService(row), { status: 201 })
        }),
      ),
      http.patch(
        url('/maintenance-windows/:id'),
        secured(({ user, id, body }) => {
          const row = db.windows.find((w) => w.maintenance_window_id === id)
          if (!row || !ownServices(user).some((s) => s.service_id === row.service_id)) return notFound()
          const next = { ...row, ...pick(body, ['name', 'description', 'starts_at', 'ends_at', 'is_active']) }
          if (next.starts_at >= next.ends_at) return invalid('ends_at', 'Must be after the start')
          Object.assign(row, next, { updated_at: nowIso() })
          return HttpResponse.json(withService(row))
        }),
      ),
    ],

    notifications: [
      http.get(
        url('/notification-channels'),
        secured(({ user }) => HttpResponse.json(db.channels.filter((c) => c.user_id === user.user_id))),
      ),
      http.post(
        url('/notification-channels'),
        secured(({ user, body }) => {
          const now = nowIso()
          const row = {
            channel_id: nextId(db.channels.map((c) => c.channel_id)),
            user_id: user.user_id,
            name: String(body.name),
            channel_type: body.channel_type as 'email' | 'webhook',
            config: body.config as { address?: string; url?: string },
            is_active: true,
            created_at: now,
            updated_at: now,
          }
          db.channels.push(row)
          return HttpResponse.json(row, { status: 201 })
        }),
      ),
      http.patch(
        url('/notification-channels/:id'),
        secured(({ user, id, body }) => {
          const row = db.channels.find((c) => c.channel_id === id && c.user_id === user.user_id)
          if (!row) return notFound()
          Object.assign(row, pick(body, ['name', 'config', 'is_active']), { updated_at: nowIso() })
          return HttpResponse.json(row)
        }),
      ),
      http.get(
        url('/notification-rules'),
        secured(({ user }) => {
          const own = new Set(ownServices(user).map((s) => s.service_id))
          return HttpResponse.json(db.rules.filter((r) => own.has(r.service_id)).map(readRule))
        }),
      ),
      http.post(
        url('/notification-rules'),
        secured(({ user, body }) => {
          if (!ownServices(user).some((s) => s.service_id === body.service_id))
            return invalid('service_id', 'Choose one of your services')
          if (!db.channels.some((c) => c.channel_id === body.channel_id && c.user_id === user.user_id)) {
            return invalid('channel_id', 'Choose one of your channels')
          }
          const duplicate = db.rules.some(
            (r) =>
              r.service_id === body.service_id && r.channel_id === body.channel_id && r.event_type === body.event_type,
          )
          if (duplicate) return fail(409, 'This rule already exists.')
          const now = nowIso()
          const row = {
            rule_id: nextId(db.rules.map((r) => r.rule_id)),
            service_id: Number(body.service_id),
            channel_id: Number(body.channel_id),
            event_type: body.event_type as 'opened' | 'resolved',
            is_enabled: true,
            created_at: now,
            updated_at: now,
          }
          db.rules.push(row)
          return HttpResponse.json(readRule(row), { status: 201 })
        }),
      ),
      http.patch(
        url('/notification-rules/:id'),
        secured(({ user, id, body }) => {
          const row = db.rules.find((r) => r.rule_id === id)
          if (!row || !ownServices(user).some((s) => s.service_id === row.service_id)) return notFound()
          Object.assign(row, pick(body, ['is_enabled']), { updated_at: nowIso() })
          return HttpResponse.json(readRule(row))
        }),
      ),
      http.get(
        url('/notification-logs'),
        secured(({ user, query }) => {
          const own = new Set(ownServices(user).map((s) => s.service_id))
          const status = query.get('status')
          const items = db.logs
            .flatMap((log) => {
              const rule = db.rules.find((r) => r.rule_id === log.rule_id)
              if (!rule || !own.has(rule.service_id) || (status && log.status !== status)) return []
              return [
                { ...log, service_name: serviceName(rule.service_id), channel_name: channelName(rule.channel_id) },
              ]
            })
            .sort((a, b) => b.created_at.localeCompare(a.created_at))
          return paged(items, query)
        }),
      ),
    ],

    analytics: [
      http.get(
        url('/analytics/summary'),
        secured(({ user, query }) => {
          const services = ownServices(user).map(readService)
          const own = new Set(services.map((s) => s.service_id))
          const since = sinceIso(readRange(query))
          const {
            success,
            failure,
            maintenance: _maintenance,
            ...stats
          } = measure(db.checks.filter((c) => own.has(c.service_id) && c.checked_at >= since))
          const count = (status: ServiceStatus) => services.filter((s) => s.current_status === status).length
          return HttpResponse.json({
            total_services: services.length,
            healthy: count('healthy'),
            failing: count('failing'),
            maintenance: count('maintenance'),
            paused: count('paused'),
            unknown: count('unknown'),
            open_incidents: db.incidents.filter((i) => own.has(i.service_id) && i.status === 'open').length,
            ...stats,
            total_checks: success + failure,
            failed_checks: failure,
          })
        }),
      ),
      http.get(
        url('/analytics/timeseries'),
        secured(({ user, query }) => {
          const range = readRange(query)
          const service = query.get('service_id')
          const own = new Set(ownServices(user).map((s) => s.service_id))
          const checks = db.checks.filter(
            (c) => own.has(c.service_id) && (!service || c.service_id === Number(service)),
          )
          const points: TimeseriesPoint[] = buckets(range).map(({ start, end }) => ({
            bucket_start: start,
            ...measure(checks.filter((c) => c.checked_at >= start && c.checked_at < end)),
          }))
          return HttpResponse.json({ bucket: range === '24h' ? 'hour' : 'day', points })
        }),
      ),
      http.get(
        url('/analytics/services'),
        secured(({ user, query }) => {
          const since = sinceIso(readRange(query))
          return HttpResponse.json(
            ownServices(user).map((s) => {
              const {
                success,
                failure,
                maintenance: _maintenance,
                ...stats
              } = measure(db.checks.filter((c) => c.service_id === s.service_id && c.checked_at >= since))
              return {
                service_id: s.service_id,
                service_name: s.name,
                group_name: db.groups.find((g) => g.group_id === s.group_id)?.name ?? '',
                ...stats,
                total_checks: success + failure,
                failed_checks: failure,
                incident_count: db.incidents.filter((i) => i.service_id === s.service_id && i.started_at >= since)
                  .length,
              }
            }),
          )
        }),
      ),
      http.get(
        url('/analytics/incidents'),
        secured(({ user, query }) => {
          const range = readRange(query)
          const since = sinceIso(range)
          const own = new Set(ownServices(user).map((s) => s.service_id))
          const incidents = db.incidents.filter((i) => own.has(i.service_id))
          const resolved = incidents.filter((i) => i.resolved_at && i.resolved_at >= since)
          const durations = resolved.map((i) => (Date.parse(i.resolved_at!) - Date.parse(i.started_at)) / 1000)
          return HttpResponse.json({
            opened: incidents.filter((i) => i.detected_at >= since).length,
            resolved: resolved.length,
            open_now: incidents.filter((i) => i.status === 'open').length,
            mean_time_to_resolve_seconds: durations.length
              ? round(durations.reduce((a, b) => a + b, 0) / durations.length)
              : null,
            points: buckets(range).map(({ start, end }) => ({
              bucket_start: start,
              opened: incidents.filter((i) => i.detected_at >= start && i.detected_at < end).length,
              resolved: incidents.filter((i) => i.resolved_at && i.resolved_at >= start && i.resolved_at < end).length,
            })),
          })
        }),
      ),
    ],
  }

  return DEMO_AREAS.filter((area) => areas.includes(area)).flatMap((area) => handlers[area])
}
