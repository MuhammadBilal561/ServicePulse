import { screen, waitFor, within } from '@testing-library/react'
import { expect, test } from 'vitest'

import { getDb } from '../mocks/handlers'
import { renderApp } from '../test/utils'

const rows = async (name: string) =>
  within(await screen.findByRole('table', { name }))
    .getAllByRole('row')
    .slice(1)

test('lists incidents, newest first, and filters open ones', async () => {
  const { user, router } = renderApp('/incidents')
  const all = await rows('Incidents')
  expect(all).toHaveLength(getDb().incidents.length)
  expect(all[0]).toHaveTextContent('Checkout API')
  expect(all[0]).toHaveTextContent('Open')
  await user.selectOptions(screen.getByLabelText('Status'), 'Open')
  await waitFor(async () => expect(await rows('Incidents')).toHaveLength(1))
  expect(router.state.location.search).toBe('?status=open')
})

test('an open incident shows only what has happened so far', async () => {
  const open = getDb().incidents.find((i) => i.status === 'open')!
  renderApp(`/incidents/${open.incident_id}`)
  const steps = within(await screen.findByRole('list', { name: 'Timeline' })).getAllByRole('listitem')
  expect(steps.map((s) => s.querySelector('p')?.textContent)).toEqual(['First failed check', 'Incident opened'])
  expect(screen.getByText('Not yet')).toBeInTheDocument()
  expect(screen.getByText('Ongoing for')).toBeInTheDocument()
})

test('a resolved incident shows its timeline and only its own checks', async () => {
  const incident = getDb().incidents.find((i) => i.service_id === 3)!
  renderApp(`/incidents/${incident.incident_id}`)
  const steps = within(await screen.findByRole('list', { name: 'Timeline' })).getAllByRole('listitem')
  expect(steps).toHaveLength(3)
  expect(steps[2]).toHaveTextContent('Incident resolved')

  const expected = getDb().checks.filter(
    (c) => c.service_id === 3 && c.checked_at >= incident.started_at && c.checked_at <= incident.resolved_at!,
  )
  expect(await screen.findByText(`1 to 10 of ${expected.length}`)).toBeInTheDocument()
  const checks = await rows('Check results')
  // The two successes that resolved it, then the failures before them.
  for (const row of checks.slice(0, 2)) expect(row).toHaveTextContent('Success')
  for (const row of checks.slice(2)) expect(row).toHaveTextContent('Failure')
})

test('there is no way to resolve an incident by hand', async () => {
  renderApp('/incidents/1')
  await screen.findByRole('heading', { name: 'Incident 1' })
  expect(screen.queryByRole('button', { name: /resolve|acknowledge/i })).not.toBeInTheDocument()
})

test('a service page lists its incidents', async () => {
  renderApp('/services/2')
  expect((await rows('Incidents')).length).toBeGreaterThanOrEqual(2)
})

test('no incidents and an unknown incident are both explained', async () => {
  getDb().incidents = []
  const { router } = renderApp('/incidents')
  expect(await screen.findByText('No incidents so far')).toBeInTheDocument()
  await router.navigate('/incidents/77')
  expect(await screen.findByRole('alert')).toHaveTextContent('Not found')
})
