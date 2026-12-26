import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen } from '@testing-library/react'
import { http, HttpResponse } from 'msw/http'
import { expect, test } from 'vitest'

import { server } from '../test/setup'
import { BackendStatus } from './BackendStatus'

const show = () =>
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <BackendStatus show />
    </QueryClientProvider>,
  )

// These replies are copied from backend/app/main.py.
test.each([
  ['Backend online', () => HttpResponse.json({ status: 'healthy' })],
  ['Backend has no database', () => HttpResponse.json({ detail: 'Database unavailable' }, { status: 503 })],
  ['Backend offline', () => HttpResponse.error()],
  // What a development proxy answers when nothing listens behind it.
  ['Backend offline', () => new HttpResponse('', { status: 500 })],
])('shows "%s"', async (text, reply) => {
  server.use(http.get('*/health/db', reply))
  show()
  expect(await screen.findByText(text)).toBeInTheDocument()
})
