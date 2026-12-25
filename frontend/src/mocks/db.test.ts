import { expect, test } from 'vitest'

import { createDb } from './db'
import { parseAreas } from './handlers'

const db = createDb()

/** The demo data must obey the same rules as the real tables, or screens get tested on impossible rows. */
test('incidents follow the database constraints', () => {
  expect(db.incidents.length).toBeGreaterThan(3)
  for (const incident of db.incidents) {
    expect(incident.started_at <= incident.detected_at).toBe(true)
    const resolved = incident.status === 'resolved'
    expect(incident.resolved_at !== null).toBe(resolved)
    expect(incident.resolved_by_result_id !== null).toBe(resolved)
    for (const id of [incident.first_failure_result_id, incident.opened_by_result_id]) {
      expect(db.checks.find((c) => c.result_id === id)?.service_id).toBe(incident.service_id)
    }
  }
  const open = db.incidents.filter((i) => i.status === 'open').map((i) => i.service_id)
  expect(open).toEqual([2])
})

test('checks, settings, windows and logs follow the database constraints', () => {
  expect(new Set(db.checks.map((c) => c.result_id)).size).toBe(db.checks.length)
  for (const check of db.checks) {
    expect(check.response_time_ms === null || check.response_time_ms >= 0).toBe(true)
  }
  for (const config of db.configs) {
    expect(config.timeout_seconds).toBeGreaterThan(0)
    expect(config.timeout_seconds).toBeLessThanOrEqual(config.interval_seconds)
  }
  for (const window of db.windows) expect(window.starts_at < window.ends_at).toBe(true)
  for (const log of db.logs) expect(log.sent_at !== null).toBe(log.status === 'sent')
  const keys = db.rules.map((r) => `${r.service_id}/${r.channel_id}/${r.event_type}`)
  expect(new Set(keys).size).toBe(keys.length)
})

test('demo areas can be switched off one at a time', () => {
  expect(parseAreas(undefined)).toHaveLength(7)
  expect(parseAreas('incidents, analytics, nonsense')).toEqual(['incidents', 'analytics'])
})
