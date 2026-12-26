import { expect, test } from 'vitest'

import { formatAgo, formatDuration, formatMs, formatPercent, fromLocalInput, toLocalInput } from './format'

test('percentages never round up to 100%', () => {
  expect(formatPercent(99.999)).toBe('99.99%')
  expect(formatPercent(100)).toBe('100%')
  expect(formatPercent(99.1)).toBe('99.1%')
  expect(formatPercent(0)).toBe('0%')
  expect(formatPercent(null)).toBe('–')
})

test('a missing time is not shown as 0 ms', () => {
  expect(formatMs(null)).toBe('–')
  expect(formatMs(0)).toBe('0 ms')
  expect(formatMs(1234)).toBe('1,234 ms')
})

test.each([
  [45, '45 s'],
  [90, '1 min 30 s'],
  [900, '15 min'],
  [5400, '1 h 30 min'],
  [7200, '2 h'],
  [100_800, '1 d 4 h'],
  [null, '–'],
])('formats a duration of %s seconds as %s', (seconds, text) => {
  expect(formatDuration(seconds)).toBe(text)
})

test('describes past times', () => {
  const now = Date.parse('2026-01-10T12:00:00Z')
  expect(formatAgo('2026-01-10T11:59:50Z', now)).toBe('just now')
  expect(formatAgo('2026-01-10T11:45:00Z', now)).toBe('15 min ago')
  expect(formatAgo('2026-01-10T09:00:00Z', now)).toBe('3 h ago')
  expect(formatAgo('2026-01-07T12:00:00Z', now)).toBe('3 d ago')
})

test('form times are local and requests are UTC', () => {
  // The tests run in Asia/Karachi, which is UTC+5.
  expect(fromLocalInput('2026-01-10T17:30')).toBe('2026-01-10T12:30:00.000Z')
  expect(toLocalInput('2026-01-10T12:30:00Z')).toBe('2026-01-10T17:30')
})
