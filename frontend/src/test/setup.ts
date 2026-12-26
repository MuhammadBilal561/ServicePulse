import '@testing-library/jest-dom/vitest'

import { cleanup, configure } from '@testing-library/react'
import { http, HttpResponse } from 'msw/http'
import { setupServer } from 'msw/node'
import { afterAll, afterEach, beforeAll, beforeEach, vi } from 'vitest'

import { createHandlers, resetDb } from '../mocks/handlers'

// The first test in a file also waits for its page's code to be compiled.
configure({ asyncUtilTimeout: 5000 })

export const server = setupServer(
  http.get('*/health/db', () => HttpResponse.json({ status: 'healthy' })),
  ...createHandlers(),
)

// MSW 3 renamed onUnhandledRequest to this. The old name is ignored, which would let
// unmocked requests out to the network. src/test/setup.test.ts checks that they are blocked.
beforeAll(() => server.listen({ onUnhandledFrame: 'error' }))
beforeEach(() => resetDb())
afterEach(() => {
  cleanup()
  server.resetHandlers()
  sessionStorage.clear()
  localStorage.clear()
})
afterAll(() => server.close())

// Browser features that jsdom lacks.
window.scrollTo = vi.fn() as unknown as typeof window.scrollTo
HTMLDialogElement.prototype.showModal ??= function (this: HTMLDialogElement) {
  this.open = true
}
HTMLDialogElement.prototype.close ??= function (this: HTMLDialogElement) {
  this.open = false
}
