import { http, HttpResponse } from 'msw/http'
import { expect, test, vi } from 'vitest'

import { API, server } from '../test/utils'
import { ApiError, onUnauthorized, request } from './client'
import { getToken, setToken } from './token'

const failure = (promise: Promise<unknown>) =>
  promise.then(
    () => Promise.reject(new Error('The request should have failed')),
    (error: ApiError) => error,
  )

test('sends the token, the JSON body and only the filters that are set', async () => {
  setToken('abc')
  let seen: { url: URL; auth: string | null; body: unknown } | undefined
  server.use(
    http.post(`${API}/thing`, async ({ request }) => {
      seen = { url: new URL(request.url), auth: request.headers.get('Authorization'), body: await request.json() }
      return HttpResponse.json({ ok: true })
    }),
  )
  const result = await request('/thing', {
    method: 'POST',
    body: { a: 1 },
    query: { page: 2, search: '', status: undefined, is_active: false },
  })
  expect(result).toEqual({ ok: true })
  expect(seen?.auth).toBe('Bearer abc')
  expect(seen?.body).toEqual({ a: 1 })
  expect(seen?.url.search).toBe('?page=2&is_active=false')
})

test('maps a FastAPI 422 to messages by field', async () => {
  server.use(
    http.get(`${API}/thing`, () =>
      HttpResponse.json({ detail: [{ loc: ['body', 'name'], msg: 'Too long', type: 'x' }] }, { status: 422 }),
    ),
  )
  const error = await failure(request('/thing'))
  expect(error).toBeInstanceOf(ApiError)
  expect(error.status).toBe(422)
  expect(error.fieldErrors).toEqual({ name: 'Too long' })
})

test('shows the detail of a 409 but hides the detail of a 500', async () => {
  server.use(
    http.get(`${API}/conflict`, () => HttpResponse.json({ detail: 'Name taken' }, { status: 409 })),
    http.get(`${API}/broken`, () => HttpResponse.json({ detail: 'psycopg stack trace' }, { status: 500 })),
  )
  expect((await failure(request('/conflict'))).message).toBe('Name taken')
  expect((await failure(request('/broken'))).message).not.toContain('psycopg')
})

test('reports an unreachable server and an unreadable reply', async () => {
  server.use(
    http.get(`${API}/down`, () => HttpResponse.error()),
    http.get(`${API}/html`, () => new HttpResponse('<html></html>', { headers: { 'Content-Type': 'text/html' } })),
  )
  expect((await failure(request('/down'))).message).toMatch(/couldn’t reach the server/)
  expect((await failure(request('/html'))).message).toMatch(/couldn’t read/)
})

test('a 401 ends the session once, even when several requests fail together', async () => {
  setToken('old')
  const listener = vi.fn()
  const stop = onUnauthorized(listener)
  server.use(http.get(`${API}/thing`, () => HttpResponse.json({ detail: 'Expired' }, { status: 401 })))
  await Promise.all([failure(request('/thing')), failure(request('/thing'))])
  expect(listener).toHaveBeenCalledTimes(1)
  expect(getToken()).toBeNull()
  stop()
})

test('a late 401 from an old session does not end the new one', async () => {
  setToken('old')
  const listener = vi.fn()
  const stop = onUnauthorized(listener)
  server.use(
    http.get(`${API}/thing`, () => {
      setToken('new')
      return HttpResponse.json({ detail: 'Expired' }, { status: 401 })
    }),
  )
  await failure(request('/thing'))
  expect(listener).not.toHaveBeenCalled()
  expect(getToken()).toBe('new')
  stop()
})
