import { screen, waitFor, within } from '@testing-library/react'
import { http, HttpResponse } from 'msw/http'
import { expect, test } from 'vitest'

import { getDb } from '../mocks/handlers'
import { API, renderApp, server } from '../test/utils'

const rows = async (name: string) =>
  within(await screen.findByRole('table', { name }))
    .getAllByRole('row')
    .slice(1)

test('lists services with a status in words', async () => {
  renderApp('/services')
  const list = await rows('Services')
  expect(list).toHaveLength(8)
  expect(list[0]).toHaveTextContent('Billing API')
  expect(list.find((r) => r.textContent?.includes('Checkout API'))).toHaveTextContent('Failing')
  expect(list.find((r) => r.textContent?.includes('Event intake'))).toHaveTextContent('No checks yet')
})

test('filters by status and search, keeps them in the address, and clears them', async () => {
  const { user, router } = renderApp('/services?status=paused')
  await waitFor(async () => expect(await rows('Services')).toHaveLength(1))
  await user.type(screen.getByLabelText('Search'), 'zzz')
  expect(await screen.findByText('No services match these filters')).toBeInTheDocument()
  expect(router.state.location.search).toBe('?status=paused&search=zzz')
  await user.click(screen.getByRole('button', { name: 'Clear filters' }))
  await waitFor(async () => expect(await rows('Services')).toHaveLength(8))
  expect(screen.getByLabelText('Search')).toHaveValue('')
})

test('an invalid filter in the address is ignored', async () => {
  renderApp('/services?status=nonsense&group_id=abc&page=-4')
  expect(await rows('Services')).toHaveLength(8)
})

test('creates a service after checking the form', async () => {
  const { user, router } = renderApp('/services/new')
  await user.click(await screen.findByRole('button', { name: 'Create service' }))
  expect(await screen.findByText('Enter a name')).toBeInTheDocument()
  expect(screen.getByLabelText('Group')).toHaveAccessibleDescription('Choose a group')
  expect(screen.getByLabelText('Target')).toHaveAccessibleDescription(/Choose a target/)

  await user.type(screen.getByLabelText('Name'), '  Help centre ')
  await user.selectOptions(screen.getByLabelText('Group'), 'Storefront')
  await user.selectOptions(screen.getByLabelText('Target'), 'always-up')
  await user.click(screen.getByRole('button', { name: 'Create service' }))
  expect(await screen.findByRole('heading', { name: 'Help centre' })).toBeInTheDocument()
  expect(router.state.location.pathname).toBe('/services/9')
  expect(screen.getByText('Service created')).toBeInTheDocument()
  expect(getDb().services.at(-1)).toMatchObject({
    name: 'Help centre',
    group_id: 1,
    target_key: 'always-up',
    description: null,
  })
})

test('a name that is taken is explained on the form', async () => {
  const { user } = renderApp('/services/new')
  await user.type(await screen.findByLabelText('Name'), 'checkout api')
  await user.selectOptions(screen.getByLabelText('Group'), 'Storefront')
  await user.selectOptions(screen.getByLabelText('Target'), 'flaky')
  await user.click(screen.getByRole('button', { name: 'Create service' }))
  expect(await screen.findByRole('alert')).toHaveTextContent('already exists in the group')
  expect(screen.getByLabelText('Name')).toHaveValue('checkout api')
})

test('a rejected field is marked with the message from the API', async () => {
  server.use(
    http.post(`${API}/services`, () =>
      HttpResponse.json(
        { detail: [{ loc: ['body', 'target_key'], msg: 'Target was withdrawn', type: 'x' }] },
        { status: 422 },
      ),
    ),
  )
  const { user } = renderApp('/services/new')
  await user.type(await screen.findByLabelText('Name'), 'Something')
  await user.selectOptions(screen.getByLabelText('Group'), 'Storefront')
  await user.selectOptions(screen.getByLabelText('Target'), 'flaky')
  await user.click(screen.getByRole('button', { name: 'Create service' }))
  expect(await screen.findByText('Target was withdrawn')).toBeInTheDocument()
  expect(screen.getByLabelText('Target')).toBeInvalid()
})

test('edits a service', async () => {
  const { user } = renderApp('/services/1/edit')
  const name = await screen.findByLabelText('Name')
  expect(name).toHaveValue('Shop website')
  await user.clear(name)
  await user.type(name, 'Shop front')
  await user.click(screen.getByRole('button', { name: 'Save' }))
  expect(await screen.findByRole('heading', { name: 'Shop front' })).toBeInTheDocument()
})

test('deactivates a service only after confirmation, then reactivates it', async () => {
  const { user } = renderApp('/services/1')
  await user.click(await screen.findByRole('button', { name: 'Deactivate' }))
  const dialog = screen.getByRole('dialog', { name: 'Deactivate Shop website?' })
  expect(getDb().services[0].is_active).toBe(true)
  await user.click(within(dialog).getByRole('button', { name: 'Deactivate' }))
  expect(await screen.findByText(/isn’t being checked/)).toBeInTheDocument()
  expect(getDb().services[0].is_active).toBe(false)
  await user.click(screen.getByRole('button', { name: 'Reactivate' }))
  await waitFor(() => expect(getDb().services[0].is_active).toBe(true))
})

test('a missing service and a malformed address are both explained', async () => {
  const { router } = renderApp('/services/999')
  expect(await screen.findByRole('alert')).toHaveTextContent('Not found')
  await router.navigate('/services/abc')
  expect(await screen.findByRole('heading', { name: 'Page not found' })).toBeInTheDocument()
})

test('a failed list can be retried', async () => {
  server.use(http.get(`${API}/services`, () => HttpResponse.json({}, { status: 500 }), { once: true }))
  const { user } = renderApp('/services')
  await user.click(await screen.findByRole('button', { name: 'Try again' }))
  expect(await rows('Services')).toHaveLength(8)
})

test('a new user is led from an empty list to creating a group', async () => {
  getDb().groups = []
  getDb().services = []
  const { user, router } = renderApp('/services')
  expect(await screen.findByText('No services yet')).toBeInTheDocument()
  await user.click(screen.getByRole('link', { name: 'Add a service' }))
  await user.click(await screen.findByRole('link', { name: 'Go to groups' }))
  await user.click(await screen.findByRole('button', { name: 'Create a group' }))
  await user.click(screen.getByRole('button', { name: 'Create group' }))
  expect(await screen.findByText('Enter a name')).toBeInTheDocument()
  await user.type(screen.getByLabelText('Name'), 'First group')
  await user.click(screen.getByRole('button', { name: 'Create group' }))
  expect(await rows('Groups')).toHaveLength(1)
  expect(router.state.location.pathname).toBe('/groups')
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
})

test('edits and deactivates a group', async () => {
  const { user } = renderApp('/groups')
  await user.click(await screen.findByRole('button', { name: 'Edit Storefront' }))
  await user.clear(screen.getByLabelText('Name'))
  await user.type(screen.getByLabelText('Name'), 'Internal tools')
  await user.click(screen.getByRole('button', { name: 'Save' }))
  expect(await screen.findByRole('alert')).toHaveTextContent('already have a group')
  await user.click(screen.getByRole('button', { name: 'Cancel' }))

  await user.click(screen.getByRole('button', { name: 'Deactivate Storefront' }))
  await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Deactivate' }))
  expect(await screen.findByRole('button', { name: 'Reactivate Storefront' })).toBeInTheDocument()
})
