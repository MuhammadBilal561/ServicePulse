import { expect, test } from 'vitest'

import { createDb, seedIncidents } from './db'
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

/** Replaces the seeded checks of service 1: F failed, S succeeded, m and M the same during maintenance. */
function incidentsFrom(results: string) {
  const own = createDb()
  const sample = own.checks[0]
  own.checks = [...results].map((letter, index) => ({
    ...sample,
    service_id: 1,
    result_id: index + 1,
    checked_at: new Date(Date.UTC(2026, 0, 1, 0, index)).toISOString(),
    is_success: letter === 'S' || letter === 'M',
    is_maintenance: letter.toLowerCase() === 'm',
  }))
  own.incidents = []
  own.events = []
  seedIncidents(own)
  return own.incidents.map((i) => [i.first_failure_result_id, i.opened_by_result_id, i.resolved_by_result_id])
}

test.each([
  ['two failures open nothing', 'FFSS', []],
  ['a success in between restarts the count of failures', 'FFSFF', []],
  ['the third failure in a row opens an incident', 'SFFF', [[2, 4, null]]],
  ['one success does not resolve it', 'FFFS', [[1, 3, null]]],
  ['the second success in a row resolves it', 'FFFSS', [[1, 3, 5]]],
  ['a failure in between restarts the count of successes', 'FFFSFS', [[1, 3, null]]],
  ['a failure after one success stays in the same incident', 'FFFSFFFSS', [[1, 3, 9]]],
  [
    'a new incident needs three new failures',
    'FFFSSFFSFFF',
    [
      [1, 3, 5],
      [9, 11, null],
    ],
  ],
  ['maintenance failures never open an incident', 'mmmm', []],
  ['maintenance successes never resolve one', 'FFFMM', [[1, 3, null]]],
  ['maintenance checks are skipped, so both counts carry on after them', 'FFmMFSmMS', [[1, 5, 9]]],
])('%s (%s)', (_rule, results, expected) => {
  expect(incidentsFrom(results)).toEqual(expected)
})

test('a resolved incident is explained in its last event', () => {
  const last = db.events.findLast((e) => e.event_type === 'resolved')
  expect(last?.description).toBe('2 checks succeeded in a row')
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
