import { screen, waitFor, within } from '@testing-library/react'
import { http, HttpResponse } from 'msw/http'
import { expect, test } from 'vitest'

import { getDb } from '../mocks/handlers'
import { API, renderApp, server } from '../test/utils'

const checkRows = async () =>
  within(await screen.findByRole('table', { name: 'Check results' }))
    .getAllByRole('row')
    .slice(1)

test('settings are checked before saving and confirmed after', async () => {
  const { user } = renderApp('/services/1')
  const interval = await screen.findByLabelText('Interval (seconds)')
  const timeout = screen.getByLabelText('Timeout (seconds)')
  const save = screen.getByRole('button', { name: 'Save settings' })
  expect(interval).toHaveValue(900)
  expect(save).toBeDisabled()

  await user.clear(interval)
  await user.click(save)
  expect(await screen.findByText('Enter a number of seconds')).toBeInTheDocument()

  await user.type(interval, '5')
  await user.click(save)
  expect(await screen.findByText('Must not be longer than the interval')).toBeInTheDocument()
  expect(getDb().configs[0].interval_seconds).toBe(900)

  await user.clear(timeout)
  await user.type(timeout, '1.5')
  await user.click(save)
  expect(await screen.findByText('Use a whole number')).toBeInTheDocument()

  // Equal values are allowed by the database.
  await user.clear(timeout)
  await user.type(timeout, '5')
  await user.click(save)
  expect(await screen.findByText('Monitoring settings saved')).toBeInTheDocument()
  expect(getDb().configs[0]).toMatchObject({ interval_seconds: 5, timeout_seconds: 5, is_enabled: true })
  expect(save).toBeDisabled()
})

test('pausing monitoring changes the status of the service', async () => {
  const { user } = renderApp('/services/1')
  await user.click(await screen.findByLabelText('Monitoring enabled'))
  await user.click(screen.getByRole('button', { name: 'Save settings' }))
  expect(await screen.findByText('Paused')).toBeInTheDocument()
})

test('a failed save keeps what was typed', async () => {
  server.use(http.put(`${API}/services/1/monitor-config`, () => HttpResponse.json({}, { status: 500 })))
  const { user } = renderApp('/services/1')
  const interval = await screen.findByLabelText('Interval (seconds)')
  await user.clear(interval)
  await user.type(interval, '120')
  await user.click(screen.getByRole('button', { name: 'Save settings' }))
  expect(await screen.findByRole('alert')).toHaveTextContent('The server had a problem')
  expect(interval).toHaveValue(120)
})

test('undo returns to the saved settings', async () => {
  const { user } = renderApp('/services/1')
  const interval = await screen.findByLabelText('Interval (seconds)')
  await user.type(interval, '0')
  await user.click(screen.getByRole('button', { name: 'Undo changes' }))
  expect(interval).toHaveValue(900)
})

test('a service without checks says so', async () => {
  renderApp('/services/8')
  expect(await screen.findByText('Results appear here after the first check.')).toBeInTheDocument()
})

test('history filters by service and result, and separates maintenance from failures', async () => {
  const { user, router } = renderApp('/checks?service_id=3')
  await waitFor(async () => expect((await checkRows())[0]).toHaveTextContent('Product search'))
  await user.selectOptions(screen.getByLabelText('Result'), 'During maintenance')
  await waitFor(async () => {
    const list = await checkRows()
    expect(list.length).toBeGreaterThan(0)
    for (const row of list) expect(row).toHaveTextContent(/Maintenance, (failed|passed)/)
  })
  await user.selectOptions(screen.getByLabelText('Result'), 'Failure')
  await waitFor(async () => {
    for (const row of await checkRows()) expect(row).not.toHaveTextContent('Maintenance')
  })
  expect(router.state.location.search).toBe('?service_id=3&outcome=failure')
})

test('history shows a timeout without inventing a status or a time', async () => {
  const timedOut = getDb().checks.findLast((c) => c.error_message?.startsWith('No reply') && !c.is_maintenance)!
  getDb().checks = [timedOut]
  renderApp('/checks')
  const [row] = await checkRows()
  const cells = within(row)
    .getAllByRole('cell')
    .map((cell) => cell.textContent)
  expect(cells.slice(3, 5)).toEqual(['–', '–'])
})

test('history pages through results and starts again when a filter changes', async () => {
  const { user, router } = renderApp('/checks')
  const first = (await checkRows())[0].textContent
  await user.click(screen.getByRole('button', { name: 'Next' }))
  expect(await screen.findByText(/^26 to 50 of/)).toBeInTheDocument()
  expect((await checkRows())[0].textContent).not.toBe(first)
  await user.selectOptions(screen.getByLabelText('Result'), 'Failure')
  await waitFor(() => expect(router.state.location.search).toBe('?outcome=failure'))
})

test('dates cover whole local days, and a backwards range is explained', async () => {
  let query = new URLSearchParams()
  server.use(
    http.get(`${API}/checks`, ({ request }) => {
      query = new URL(request.url).searchParams
      return HttpResponse.json({ items: [], total: 0, page: 1, page_size: 25 })
    }),
  )
  const { router } = renderApp('/checks?from=2026-01-10&to=2026-01-10')
  expect(await screen.findByText('No checks match these filters')).toBeInTheDocument()
  // Midnight in Karachi is 19:00 UTC on the day before.
  expect(query.get('from')).toBe('2026-01-09T19:00:00.000Z')
  expect(query.get('to')).toBe('2026-01-10T18:59:59.999Z')

  await router.navigate('/checks?from=2026-01-11&to=2026-01-10')
  expect(await screen.findByText('The From date is after the To date')).toBeInTheDocument()
})
