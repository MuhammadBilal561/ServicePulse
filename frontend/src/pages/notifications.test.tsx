import { screen, waitFor, within } from '@testing-library/react'
import { http, HttpResponse } from 'msw/http'
import { expect, test } from 'vitest'

import { getDb } from '../mocks/handlers'
import { API, renderApp, server } from '../test/utils'

const rows = async (name: string) =>
  within(await screen.findByRole('table', { name }))
    .getAllByRole('row')
    .slice(1)

test('adds an email channel after checking the address', async () => {
  const { user } = renderApp('/notifications')
  await user.click(await screen.findByRole('button', { name: 'New channel' }))
  await user.type(screen.getByLabelText('Name'), 'Managers')
  await user.type(screen.getByLabelText('Email address'), 'managers')
  await user.click(screen.getByRole('button', { name: 'Create channel' }))
  expect(await screen.findByText('Enter a valid email address')).toBeInTheDocument()
  await user.type(screen.getByLabelText('Email address'), '@servicepulse.test')
  await user.click(screen.getByRole('button', { name: 'Create channel' }))
  await waitFor(async () => expect(await rows('Channels')).toHaveLength(3))
  expect(getDb().channels.at(-1)).toMatchObject({
    channel_type: 'email',
    config: { address: 'managers@servicepulse.test' },
  })
})

test.each(['http://hooks.test/a', 'https://user:pass@hooks.test/a', 'not a url'])(
  'refuses the webhook address %s',
  async (address) => {
    const { user } = renderApp('/notifications')
    await user.click(await screen.findByRole('button', { name: 'New channel' }))
    await user.type(screen.getByLabelText('Name'), 'Hook')
    await user.selectOptions(screen.getByLabelText('Type'), 'Webhook')
    await user.type(screen.getByLabelText('Webhook address'), address)
    await user.click(screen.getByRole('button', { name: 'Create channel' }))
    expect(await screen.findByText(/Enter an https:\/\/ address/)).toBeInTheDocument()
    expect(getDb().channels).toHaveLength(2)
  },
)

test('an error about the address from the API appears on that field', async () => {
  server.use(
    http.patch(`${API}/notification-channels/2`, () =>
      HttpResponse.json(
        { detail: [{ loc: ['body', 'config', 'url'], msg: 'Host is not allowed', type: 'x' }] },
        { status: 422 },
      ),
    ),
  )
  const { user } = renderApp('/notifications')
  await user.click(await screen.findByRole('button', { name: 'Edit Team webhook' }))
  expect(screen.queryByLabelText('Type')).not.toBeInTheDocument()
  await user.click(screen.getByRole('button', { name: 'Save' }))
  expect(await screen.findByText('Host is not allowed')).toBeInTheDocument()
  expect(screen.getByLabelText('Webhook address')).toBeInvalid()
})

test('turns a channel off', async () => {
  const { user } = renderApp('/notifications')
  await user.click(await screen.findByRole('button', { name: 'Turn off Team webhook' }))
  expect(await screen.findByRole('button', { name: 'Turn on Team webhook' })).toBeInTheDocument()
  expect(getDb().channels[1].is_active).toBe(false)
})

test('creates a rule, and explains one that already exists', async () => {
  const { user } = renderApp('/notifications?tab=rules')
  await waitFor(() => expect(screen.getByRole('button', { name: 'New rule' })).toBeEnabled())
  await user.click(screen.getByRole('button', { name: 'New rule' }))
  await screen.findByRole('option', { name: 'Shop website' })
  await user.selectOptions(screen.getByLabelText('Service'), 'Shop website')
  await user.selectOptions(screen.getByLabelText('Send to'), 'On-call inbox')
  await user.click(screen.getByRole('button', { name: 'Create rule' }))
  expect(await screen.findByRole('alert')).toHaveTextContent('This rule already exists.')
  await user.selectOptions(screen.getByLabelText('When'), 'Incident is resolved')
  await user.click(screen.getByRole('button', { name: 'Create rule' }))
  await waitFor(async () => expect(await rows('Rules')).toHaveLength(7))
})

test('turns a rule off', async () => {
  const { user } = renderApp('/notifications?tab=rules')
  await user.click(await screen.findByRole('button', { name: 'Turn off: Shop website, Incident opens, On-call inbox' }))
  await waitFor(() => expect(getDb().rules[0].is_enabled).toBe(false))
})

test('rules need a channel first', async () => {
  getDb().channels = []
  getDb().rules = []
  const { user } = renderApp('/notifications?tab=rules')
  await user.click(await screen.findByRole('link', { name: 'Add a channel first' }))
  expect(await screen.findByText('No channels yet')).toBeInTheDocument()
})

test('the log shows failures with their reason and can be filtered', async () => {
  const { user } = renderApp('/notifications?tab=log')
  expect(await rows('Notification log')).toHaveLength(getDb().logs.length)
  await user.selectOptions(screen.getByLabelText('Status'), 'Failed')
  await waitFor(async () => {
    for (const row of await rows('Notification log')) expect(row).toHaveTextContent('The webhook replied with 502')
  })
})
