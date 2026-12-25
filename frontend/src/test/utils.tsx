import { render } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { createMemoryRouter } from 'react-router'

import { setToken } from '../api/token'
import { App, createQueryClient } from '../App'
import { routes } from '../routes'

export { server } from './setup'

export const API = '*/api/v1'

/** Renders the whole app at a path, as the demo user unless told otherwise. */
export function renderApp(path = '/', { signedIn = true } = {}) {
  if (signedIn) setToken('demo-token-1')
  const client = createQueryClient()
  client.setDefaultOptions({ queries: { ...client.getDefaultOptions().queries, retry: false } })
  const router = createMemoryRouter(routes, { initialEntries: [path] })
  return { router, user: userEvent.setup(), ...render(<App router={router} client={client} />) }
}
