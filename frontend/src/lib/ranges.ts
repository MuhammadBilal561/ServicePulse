import type { TimeRange, Timeseries } from '../api/types'
import { formatTime } from './format'

export const RANGES: { value: TimeRange; label: string }[] = [
  { value: '24h', label: '24 hours' },
  { value: '7d', label: '7 days' },
  { value: '30d', label: '30 days' },
]

export const RANGE_VALUES = RANGES.map((range) => range.value)
export const rangeLabel = (value: TimeRange) => `last ${RANGES.find((range) => range.value === value)!.label}`

// A daily bucket is a UTC day. In local time it could read as the day before.
const utcDay = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', timeZone: 'UTC' })

export const bucketLabel = (start: string, bucket: Timeseries['bucket']) =>
  bucket === 'day' ? utcDay.format(new Date(start)) : formatTime(start)

/** Five even steps that end at 100% and leave room for the lowest value. */
export function percentTicks(lowest: number) {
  const step = [1, 2, 5, 10, 25].find((size) => 100 - size * 4 <= lowest) ?? 25
  return [4, 3, 2, 1, 0].map((count) => 100 - count * step)
}
