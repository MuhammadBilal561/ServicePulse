/**
 * DEMO DATA. Nothing here is real monitoring data.
 *
 * An in-memory stand-in for the backend, used by demo mode and by the tests until
 * the endpoints in docs/api-contract.md exist. It is not part of a normal build.
 */
import type {
  CheckResult,
  Incident,
  IncidentEvent,
  MaintenanceWindow,
  MonitorConfig,
  NotificationChannel,
  NotificationLog,
  NotificationRule,
  Service,
  ServiceGroup,
  Target,
  User,
} from '../api/types'

export const DEMO_USER = { name: 'Demo User', email: 'demo@servicepulse.test', password: 'demo-password' }

type ServiceRow = Omit<Service, 'group_name' | 'current_status' | 'last_check'>
type Row<T> = Omit<T, 'service_name' | 'channel_name' | 'service_count'>

export interface Db {
  users: (User & { password: string })[]
  groups: (Row<ServiceGroup> & { user_id: number })[]
  targets: Target[]
  services: ServiceRow[]
  configs: MonitorConfig[]
  /** Oldest first. */
  checks: Row<CheckResult>[]
  incidents: Row<Incident>[]
  events: IncidentEvent[]
  windows: Row<MaintenanceWindow>[]
  channels: (NotificationChannel & { user_id: number })[]
  rules: Row<NotificationRule>[]
  logs: Row<NotificationLog>[]
}

const MINUTE = 60_000
const HOUR = 60 * MINUTE
const DAY = 24 * HOUR
const FAILURES_TO_OPEN = 3
const SUCCESSES_TO_RESOLVE = 2

const iso = (ms: number) => new Date(ms).toISOString()

/** Small seeded generator, so the demo looks the same on every load. */
function random(seed: number) {
  let a = seed
  return () => {
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

interface Seed {
  name: string
  group: number
  target: string
  description: string | null
  interval: number
  timeout: number
  latency: number
  /** [hours ago it started, hours it lasted] */
  outages?: [number, number][]
  enabled?: boolean
  /** Hours ago of the last check, for a service that stopped. null: never checked. */
  lastCheck?: number | null
}

const SEEDS: Seed[] = [
  {
    name: 'Shop website',
    group: 1,
    target: 'shop-web',
    description: 'Public storefront pages',
    interval: 900,
    timeout: 10,
    latency: 180,
    outages: [[480, 2]],
  },
  {
    name: 'Checkout API',
    group: 1,
    target: 'checkout-api',
    description: 'Creates and confirms orders',
    interval: 900,
    timeout: 10,
    latency: 340,
    outages: [
      [220, 4],
      [1.6, 2],
    ],
  },
  {
    name: 'Product search',
    group: 1,
    target: 'search-api',
    description: null,
    interval: 900,
    timeout: 5,
    latency: 120,
    outages: [[125, 3]],
  },
  {
    name: 'Staff portal',
    group: 2,
    target: 'staff-portal',
    description: 'Sign-in and staff tools',
    interval: 900,
    timeout: 15,
    latency: 260,
  },
  {
    name: 'Billing API',
    group: 2,
    target: 'billing-api',
    description: 'Invoices and payments',
    interval: 900,
    timeout: 10,
    latency: 410,
    outages: [[290, 2]],
  },
  {
    name: 'Reports API',
    group: 3,
    target: 'reports-api',
    description: null,
    interval: 1800,
    timeout: 30,
    latency: 720,
  },
  {
    name: 'Legacy export',
    group: 3,
    target: 'legacy-export',
    description: 'Being replaced by the Reports API',
    interval: 1800,
    timeout: 30,
    latency: 950,
    enabled: false,
    lastCheck: 50,
  },
  {
    name: 'Event intake',
    group: 3,
    target: 'event-intake',
    description: 'Added recently',
    interval: 900,
    timeout: 10,
    latency: 90,
    lastCheck: null,
  },
]

export function createDb(now = Date.now()): Db {
  const old = iso(now - 60 * DAY)
  const stamps = { created_at: old, updated_at: old }

  const db: Db = {
    users: [{ user_id: 1, ...DEMO_USER, role: 'user', is_active: true, created_at: old }],
    groups: [
      {
        group_id: 1,
        user_id: 1,
        name: 'Storefront',
        description: 'Everything customers see',
        is_active: true,
        ...stamps,
      },
      { group_id: 2, user_id: 1, name: 'Internal tools', description: 'Used by staff', is_active: true, ...stamps },
      { group_id: 3, user_id: 1, name: 'Data platform', description: null, is_active: true, ...stamps },
    ],
    targets: [
      ...SEEDS.map((s) => ({ target_key: s.target, label: `${s.name} target`, description: null })),
      { target_key: 'always-up', label: 'Always up', description: 'Always replies with 200' },
      { target_key: 'flaky', label: 'Flaky', description: 'Fails from time to time' },
      { target_key: 'slow', label: 'Slow', description: 'Replies after a delay' },
    ],
    services: [],
    configs: [],
    checks: [],
    incidents: [],
    events: [],
    windows: [
      {
        maintenance_window_id: 1,
        service_id: 4,
        name: 'Database upgrade',
        description: 'Short interruptions are expected',
        starts_at: iso(now - 40 * MINUTE),
        ends_at: iso(now + 80 * MINUTE),
        is_active: true,
        ...stamps,
      },
      {
        maintenance_window_id: 2,
        service_id: 1,
        name: 'Theme release',
        description: null,
        starts_at: iso(now + 2 * DAY),
        ends_at: iso(now + 2 * DAY + HOUR),
        is_active: true,
        ...stamps,
      },
      {
        maintenance_window_id: 3,
        service_id: 3,
        name: 'Index rebuild',
        description: 'Search was offline during the rebuild',
        starts_at: iso(now - 3 * DAY),
        ends_at: iso(now - 3 * DAY + 2 * HOUR),
        is_active: true,
        ...stamps,
      },
      {
        maintenance_window_id: 4,
        service_id: 6,
        name: 'Server move',
        description: 'Postponed',
        starts_at: iso(now - 6 * DAY),
        ends_at: iso(now - 6 * DAY + 3 * HOUR),
        is_active: false,
        ...stamps,
      },
    ],
    channels: [
      {
        channel_id: 1,
        user_id: 1,
        name: 'On-call inbox',
        channel_type: 'email',
        config: { address: 'oncall@servicepulse.test' },
        is_active: true,
        ...stamps,
      },
      {
        channel_id: 2,
        user_id: 1,
        name: 'Team webhook',
        channel_type: 'webhook',
        config: { url: 'https://hooks.servicepulse.test/incidents' },
        is_active: true,
        ...stamps,
      },
    ],
    rules: [],
    logs: [],
  }

  SEEDS.forEach((seed, index) => {
    const service_id = index + 1
    db.services.push({
      service_id,
      group_id: seed.group,
      name: seed.name,
      description: seed.description,
      target_key: seed.target,
      is_active: true,
      ...stamps,
    })
    db.configs.push({
      config_id: service_id,
      service_id,
      interval_seconds: seed.interval,
      timeout_seconds: seed.timeout,
      is_enabled: seed.enabled ?? true,
      ...stamps,
    })
    if (seed.lastCheck !== null) seedChecks(db, seed, service_id, now)
  })

  db.checks.sort((a, b) => a.checked_at.localeCompare(b.checked_at) || a.service_id - b.service_id)
  db.checks.forEach((check, index) => (check.result_id = index + 1))
  seedIncidents(db)
  seedNotifications(db)
  return db
}

function seedChecks(db: Db, seed: Seed, service_id: number, now: number) {
  const next = random(service_id * 7919)
  const step = seed.interval * 1000
  const newest = now - (seed.lastCheck ?? 0) * HOUR - 2 * MINUTE
  const windows = db.windows.filter((w) => w.service_id === service_id && w.is_active)
  const steps = Math.floor((30 * DAY - (now - newest)) / step)

  for (let i = steps; i >= 0; i--) {
    const at = newest - i * step
    const checked_at = iso(at)
    const is_maintenance = windows.some((w) => checked_at >= w.starts_at && checked_at <= w.ends_at)
    const outage = seed.outages?.some(([ago, hours]) => at >= now - ago * HOUR && at < now - (ago - hours) * HOUR)
    const chance = next()
    const jitter = next()
    // The newest checks never fail by chance, so each service keeps its intended status.
    const blip = i > 3 && chance < 0.004
    const failed = outage || blip || (is_maintenance && chance < 0.6)
    const timedOut = failed && jitter < 0.3
    const wave = 1 + 0.18 * Math.sin((at / DAY) * 2 * Math.PI)
    const spike = jitter > 0.97 ? 2.2 : 1
    const latency = Math.round(seed.latency * wave * spike * (0.8 + 0.4 * chance))
    db.checks.push({
      result_id: 0,
      service_id,
      checked_at,
      response_time_ms: timedOut ? null : failed ? Math.round(latency * 1.6) : latency,
      http_status_code: timedOut ? null : failed ? (jitter < 0.7 ? 503 : 500) : 200,
      is_success: !failed,
      is_maintenance,
      error_message: !failed
        ? null
        : timedOut
          ? `No reply within ${seed.timeout} seconds`
          : 'The server returned an error',
    })
  }
}

/** Applies the incident rules in section 6 of docs/api-contract.md to the checks. */
export function seedIncidents(db: Db) {
  for (const { service_id } of db.services) {
    let failures: Row<CheckResult>[] = []
    let successes = 0
    let open: Row<Incident> | null = null
    for (const check of db.checks) {
      if (check.service_id !== service_id || check.is_maintenance) continue
      if (check.is_success) {
        failures = []
        successes++
        if (open && successes === SUCCESSES_TO_RESOLVE) {
          open.status = 'resolved'
          open.resolved_at = check.checked_at
          open.resolved_by_result_id = check.result_id
          open = null
        }
        continue
      }
      successes = 0
      failures.push(check)
      if (!open && failures.length === FAILURES_TO_OPEN) {
        open = {
          incident_id: 0,
          service_id,
          first_failure_result_id: failures[0].result_id,
          opened_by_result_id: check.result_id,
          resolved_by_result_id: null,
          status: 'open',
          started_at: failures[0].checked_at,
          detected_at: check.checked_at,
          resolved_at: null,
        }
        db.incidents.push(open)
      }
    }
  }
  db.incidents.sort((a, b) => a.started_at.localeCompare(b.started_at))
  db.incidents.forEach((incident, index) => {
    incident.incident_id = index + 1
    const add = (event_type: 'opened' | 'resolved', result_id: number, event_at: string, description: string) =>
      db.events.push({
        event_id: db.events.length + 1,
        incident_id: incident.incident_id,
        result_id,
        event_type,
        event_at,
        description,
      })
    add('opened', incident.opened_by_result_id, incident.detected_at, `${FAILURES_TO_OPEN} checks failed in a row`)
    if (incident.resolved_at && incident.resolved_by_result_id) {
      add(
        'resolved',
        incident.resolved_by_result_id,
        incident.resolved_at,
        `${SUCCESSES_TO_RESOLVE} checks succeeded in a row`,
      )
    }
  })
}

function seedNotifications(db: Db) {
  const stamps = { created_at: db.groups[0].created_at, updated_at: db.groups[0].created_at }
  const add = (service_id: number, channel_id: number, event_type: 'opened' | 'resolved', is_enabled = true) =>
    db.rules.push({ rule_id: db.rules.length + 1, service_id, channel_id, event_type, is_enabled, ...stamps })
  add(1, 1, 'opened')
  add(2, 1, 'opened')
  add(2, 1, 'resolved')
  add(2, 2, 'opened')
  add(3, 1, 'opened', false)
  add(5, 1, 'opened')

  for (const event of db.events) {
    const incident = db.incidents.find((i) => i.incident_id === event.incident_id)!
    for (const rule of db.rules) {
      if (!rule.is_enabled || rule.service_id !== incident.service_id || rule.event_type !== event.event_type) continue
      // The webhook shows the failed and pending states.
      const status = rule.channel_id === 1 ? 'sent' : incident.status === 'open' ? 'pending' : 'failed'
      const at = new Date(event.event_at).getTime()
      db.logs.push({
        log_id: db.logs.length + 1,
        rule_id: rule.rule_id,
        incident_id: incident.incident_id,
        event_type: event.event_type,
        status,
        attempts_count: status === 'sent' ? 1 : status === 'failed' ? 5 : 2,
        last_attempt_at: iso(at + 5_000),
        next_attempt_at: status === 'pending' ? iso(at + 2 * HOUR) : null,
        sent_at: status === 'sent' ? iso(at + 5_000) : null,
        error_message: status === 'sent' ? null : 'The webhook replied with 502',
        created_at: event.event_at,
      })
    }
  }
}
