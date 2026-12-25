const dateTime = new Intl.DateTimeFormat('en-GB', {
  day: 'numeric',
  month: 'short',
  year: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
})
const day = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short' })
const time = new Intl.DateTimeFormat('en-GB', { hour: '2-digit', minute: '2-digit' })
const number = new Intl.NumberFormat('en-GB')

/** Shown wherever there is no value. */
export const NONE = '–'

export const formatDateTime = (value: string | null) => (value ? dateTime.format(new Date(value)) : NONE)
export const formatDay = (value: string) => day.format(new Date(value))
export const formatTime = (value: string) => time.format(new Date(value))
export const formatNumber = (value: number) => number.format(value)
export const formatMs = (value: number | null) => (value === null ? NONE : `${number.format(value)} ms`)

/** Rounds down, so anything short of perfect never reads as 100%. */
export function formatPercent(value: number | null) {
  if (value === null) return NONE
  // The epsilon undoes floating-point error, such as 99.1 * 100 = 9909.999….
  return `${Math.floor(value * 100 + 1e-6) / 100}%`
}

export function formatDuration(seconds: number | null) {
  if (seconds === null) return NONE
  const total = Math.max(0, Math.round(seconds))
  if (total < 60) return `${total} s`
  const minutes = Math.floor(total / 60)
  if (minutes < 60) return total % 60 && minutes < 5 ? `${minutes} min ${total % 60} s` : `${minutes} min`
  const hours = Math.floor(minutes / 60)
  if (hours < 24) return minutes % 60 ? `${hours} h ${minutes % 60} min` : `${hours} h`
  const days = Math.floor(hours / 24)
  return hours % 24 ? `${days} d ${hours % 24} h` : `${days} d`
}

export const secondsBetween = (from: string, to: string | number) =>
  (new Date(to).getTime() - new Date(from).getTime()) / 1000

export function formatAgo(value: string, now = Date.now()) {
  const seconds = secondsBetween(value, now)
  if (seconds < 45) return 'just now'
  if (seconds < 3600) return `${Math.max(1, Math.round(seconds / 60))} min ago`
  if (seconds < 86_400) return `${Math.round(seconds / 3600)} h ago`
  return `${Math.round(seconds / 86_400)} d ago`
}

/** ISO time to the local value a datetime-local input needs. */
export function toLocalInput(value: string) {
  const date = new Date(value)
  return new Date(date.getTime() - date.getTimezoneOffset() * 60_000).toISOString().slice(0, 16)
}

/** Local datetime-local value to an ISO time in UTC. */
export const fromLocalInput = (value: string) => new Date(value).toISOString()
