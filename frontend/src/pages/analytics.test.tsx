import { screen, waitFor, within } from '@testing-library/react'
import { http, HttpResponse } from 'msw/http'
import { expect, test } from 'vitest'

import type { AnalyticsSummary, Timeseries, TimeseriesPoint } from '../api/types'
import { percentTicks } from '../lib/ranges'
import { getDb } from '../mocks/handlers'
import { API, renderApp, server } from '../test/utils'

const summary: AnalyticsSummary = {
  total_services: 12,
  healthy: 9,
  failing: 2,
  maintenance: 1,
  paused: 0,
  unknown: 0,
  open_incidents: 0,
  availability_pct: 99.996,
  avg_response_ms: 210,
  p95_response_ms: 480,
  total_checks: 25000,
  failed_checks: 1,
}
const point = (bucket_start: string, values: Partial<TimeseriesPoint> = {}): TimeseriesPoint => ({
  bucket_start,
  success: 0,
  failure: 0,
  maintenance: 0,
  availability_pct: null,
  avg_response_ms: null,
  p95_response_ms: null,
  ...values,
})
const useSeries = (data: Timeseries) =>
  server.use(http.get(`${API}/analytics/timeseries`, () => HttpResponse.json(data)))

/** The tile that starts with this label. */
const tile = async (label: string | RegExp) => (await screen.findByText(label)).parentElement!

test('the dashboard shows the numbers from the API', async () => {
  server.use(http.get(`${API}/analytics/summary`, () => HttpResponse.json(summary)))
  renderApp('/')
  expect(await tile('Healthy')).toHaveTextContent('9')
  expect(await tile('Failing')).toHaveTextContent('2')
  const availability = await tile('Availability, last 24 hours')
  expect(availability).toHaveTextContent('99.99%')
  expect(availability).toHaveTextContent('1 of 25,000 checks failed')
  expect(await tile('Average response, last 24 hours')).toHaveTextContent('210 ms')
})

test('the dashboard lists open incidents and recent activity', async () => {
  renderApp('/')
  const incidents = await screen.findByRole('table', { name: 'Incidents' })
  expect(incidents).toHaveTextContent('Checkout API')
  const activity = await screen.findByRole('table', { name: 'Check results' })
  expect(within(activity).getAllByRole('row')).toHaveLength(9)
})

test('changing the range asks for new data and keeps it in the address', async () => {
  const { user, router } = renderApp('/')
  await user.click(await screen.findByRole('button', { name: '30 days' }))
  expect(await screen.findByText('Availability, last 30 days')).toBeInTheDocument()
  expect(router.state.location.search).toBe('?range=30d')
  await user.click(await screen.findByRole('button', { name: 'Show table: Availability' }))
  await waitFor(() =>
    expect(within(screen.getByRole('table', { name: 'Availability' })).getAllByRole('row')).toHaveLength(31),
  )
})

test('one failing part leaves the rest of the dashboard working', async () => {
  server.use(http.get(`${API}/analytics/summary`, () => HttpResponse.json({}, { status: 500 })))
  renderApp('/')
  expect(await screen.findByRole('alert')).toHaveTextContent('The server had a problem')
  expect(await screen.findByRole('table', { name: 'Check results' })).toBeInTheDocument()
})

test('a new user is invited to add a service', async () => {
  getDb().services = []
  renderApp('/')
  expect(await screen.findByText('Nothing is monitored yet')).toBeInTheDocument()
  expect(screen.queryByRole('group', { name: 'Time range' })).not.toBeInTheDocument()
})

test('the chart table shows missing values as missing, not as zero', async () => {
  useSeries({
    bucket: 'day',
    points: [
      point('2026-01-01T00:00:00Z', {
        success: 9,
        failure: 1,
        availability_pct: 90,
        avg_response_ms: 120,
        p95_response_ms: 300,
      }),
      point('2026-01-02T00:00:00Z'),
    ],
  })
  const { user } = renderApp('/analytics')
  await user.click(await screen.findByRole('button', { name: 'Show table: Response time' }))
  const cells = within(screen.getByRole('table', { name: 'Response time' })).getAllByRole('cell')
  expect(cells.map((c) => c.textContent)).toEqual(['1 Jan', '120 ms', '300 ms', '2 Jan', '–', '–'])
})

test.each([
  [100, [96, 97, 98, 99, 100]],
  [96.9, [96, 97, 98, 99, 100]],
  [79, [60, 70, 80, 90, 100]],
  [0, [0, 25, 50, 75, 100]],
])('the availability axis has even steps down to %s%%', (lowest, ticks) => {
  expect(percentTicks(lowest)).toEqual(ticks)
})

test('charts are drawn, with a dot for a value that stands alone', async () => {
  useSeries({
    bucket: 'day',
    points: [
      point('2026-01-01T00:00:00Z'),
      point('2026-01-02T00:00:00Z', { success: 10, availability_pct: 100, avg_response_ms: 90, p95_response_ms: 95 }),
      point('2026-01-03T00:00:00Z'),
    ],
  })
  renderApp('/analytics')
  const figure = await screen.findByRole('figure', { name: 'Availability chart' })
  await waitFor(() => expect(figure.querySelector('.recharts-line')).toBeInTheDocument())
  expect(figure.querySelectorAll('circle')).toHaveLength(1)
  const results = screen.getByRole('figure', { name: 'Check results chart' })
  expect(within(results).getByText('During maintenance')).toBeInTheDocument()
  expect(results.querySelectorAll('.recharts-bar')).toHaveLength(3)
  expect(screen.getByText('No failed checks in this time range')).toBeInTheDocument()
})

test('charts without data say so', async () => {
  useSeries({ bucket: 'day', points: [point('2026-01-01T00:00:00Z')] })
  renderApp('/analytics')
  expect(await screen.findAllByText('No checks in this time range')).toHaveLength(4)
})

test('trends can be limited to one service', async () => {
  const { user, router } = renderApp('/analytics')
  await screen.findByRole('option', { name: 'Event intake' })
  await user.selectOptions(screen.getByLabelText('Service'), 'Event intake')
  expect(await screen.findAllByText('No checks in this time range')).toHaveLength(4)
  expect(router.state.location.search).toBe('?service_id=8')
})

test('services are compared from the highest failure rate down', async () => {
  const { user } = renderApp('/analytics?range=24h')
  await user.click(await screen.findByRole('button', { name: 'Show table: Failure rate by service' }))
  const rows = within(screen.getByRole('table', { name: 'Failure rate by service' }))
    .getAllByRole('row')
    .slice(1)
  expect(rows[0]).toHaveTextContent('Checkout API')
  // The service without checks has no rate, so it is left out instead of shown as 0%.
  expect(rows.some((r) => r.textContent?.includes('Event intake'))).toBe(false)
})

test('incident numbers match the incidents', async () => {
  renderApp('/analytics?range=30d')
  expect(await tile('Open right now')).toHaveTextContent('1')
  expect(await screen.findByText('Average time to resolve')).toBeInTheDocument()
  expect(await screen.findByRole('figure', { name: 'Incidents opened and resolved chart' })).toBeInTheDocument()
})
