import { fireEvent, screen, waitFor, within } from '@testing-library/react'
import { expect, test } from 'vitest'

import { windowState } from '../lib/maintenance'
import { getDb } from '../mocks/handlers'
import { renderApp } from '../test/utils'

const rows = async () =>
  within(await screen.findByRole('table', { name: 'Maintenance windows' }))
    .getAllByRole('row')
    .slice(1)
// userEvent can't type into a datetime-local input in jsdom.
const setTime = (label: string, value: string) => fireEvent.change(screen.getByLabelText(label), { target: { value } })

test('works out the state at its edges', () => {
  const window = { starts_at: '2026-01-10T10:00:00Z', ends_at: '2026-01-10T12:00:00Z', is_active: true }
  const at = (time: string) => windowState(window, Date.parse(`2026-01-10T${time}Z`))
  expect(at('09:59:59')).toBe('scheduled')
  expect(at('10:00:00')).toBe('in progress')
  expect(at('12:00:00')).toBe('finished')
  expect(windowState({ ...window, is_active: false }, 0)).toBe('cancelled')
})

test('shows every state, and only current windows can be changed', async () => {
  renderApp('/maintenance')
  const list = await rows()
  const states = ['Scheduled', 'In progress', 'Finished', 'Cancelled']
  expect(list).toHaveLength(4)
  list.forEach((row, index) => expect(row).toHaveTextContent(states[index]))
  expect(within(list[0]).getByRole('button', { name: 'Edit Theme release' })).toBeInTheDocument()
  expect(within(list[2]).queryByRole('button')).not.toBeInTheDocument()
})

test('schedules a window, turning local times into UTC', async () => {
  const { user } = renderApp('/maintenance')
  await user.click(
    screen.queryByRole('button', { name: 'New window' }) ?? (await screen.findByRole('button', { name: 'New window' })),
  )
  await user.click(screen.getByRole('button', { name: 'Schedule' }))
  expect(await screen.findByText('Enter a start time')).toBeInTheDocument()

  const dialog = within(screen.getByRole('dialog'))
  await dialog.findByRole('option', { name: 'Billing API' })
  await user.selectOptions(dialog.getByLabelText('Service'), 'Billing API')
  await user.type(dialog.getByLabelText('Name'), 'Patch day')
  setTime('Starts', '2030-05-01T10:00')
  setTime('Ends', '2030-05-01T10:00')
  await user.click(screen.getByRole('button', { name: 'Schedule' }))
  expect(await screen.findByText('Must be after the start')).toBeInTheDocument()

  setTime('Ends', '2030-05-01T11:30')
  await user.click(screen.getByRole('button', { name: 'Schedule' }))
  expect(await screen.findByText('Maintenance window scheduled')).toBeInTheDocument()
  expect(getDb().windows.at(-1)).toMatchObject({
    service_id: 5,
    starts_at: '2030-05-01T05:00:00.000Z',
    ends_at: '2030-05-01T06:30:00.000Z',
  })
  await waitFor(async () => expect((await rows())[0]).toHaveTextContent('Patch day'))
})

test('edits a window without offering another service', async () => {
  const { user } = renderApp('/maintenance')
  await user.click(await screen.findByRole('button', { name: 'Edit Theme release' }))
  const dialog = within(screen.getByRole('dialog'))
  expect(dialog.queryByLabelText('Service')).not.toBeInTheDocument()
  await user.clear(dialog.getByLabelText('Name'))
  await user.type(dialog.getByLabelText('Name'), 'Theme rollout')
  await user.click(dialog.getByRole('button', { name: 'Save' }))
  expect(await screen.findByText('Theme rollout')).toBeInTheDocument()
})

test('cancelling the current window ends the maintenance status', async () => {
  const { user, router } = renderApp('/maintenance')
  await user.click(await screen.findByRole('button', { name: 'Cancel Database upgrade' }))
  await user.click(screen.getByRole('button', { name: 'Cancel window' }))
  expect(await screen.findByText('Maintenance window cancelled')).toBeInTheDocument()
  await router.navigate('/services/4')
  expect(await screen.findByText('Healthy')).toBeInTheDocument()
})
