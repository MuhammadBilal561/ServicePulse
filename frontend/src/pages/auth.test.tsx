import { screen, waitFor } from '@testing-library/react'
import { http, HttpResponse } from 'msw/http'
import { expect, test } from 'vitest'

import { getToken } from '../api/token'
import { DEMO_USER } from '../mocks/db'
import { API, renderApp, server } from '../test/utils'

async function fillLogin(user: ReturnType<typeof renderApp>['user'], password = DEMO_USER.password) {
  await user.type(await screen.findByLabelText('Email'), DEMO_USER.email)
  await user.type(screen.getByLabelText('Password'), password)
  await user.click(screen.getByRole('button', { name: 'Sign in' }))
}

test('a guest is sent to sign in, then on to the page they wanted', async () => {
  const { router, user } = renderApp('/some-page?tab=x', { signedIn: false })
  expect(await screen.findByRole('heading', { name: 'Sign in' })).toBeInTheDocument()
  await fillLogin(user)
  await waitFor(() => expect(router.state.location.pathname + router.state.location.search).toBe('/some-page?tab=x'))
  expect(getToken()).toBe('demo-token-1')
})

test('the login form checks its fields before calling the API', async () => {
  const { user } = renderApp('/login', { signedIn: false })
  await user.type(await screen.findByLabelText('Email'), 'nope')
  await user.click(screen.getByRole('button', { name: 'Sign in' }))
  expect(await screen.findByText('Enter a valid email address')).toBeInTheDocument()
  expect(screen.getByText('Enter your password')).toBeInTheDocument()
})

test('a wrong password shows the reason and is not called an expired session', async () => {
  const { user } = renderApp('/login', { signedIn: false })
  await fillLogin(user, 'wrong')
  expect(await screen.findByRole('alert')).toHaveTextContent('The email or password is not correct.')
  expect(screen.queryByText(/session has expired/)).not.toBeInTheDocument()
})

test('a backend without accounts is explained', async () => {
  server.use(http.post(`${API}/auth/login`, () => HttpResponse.json({ detail: 'Not Found' }, { status: 404 })))
  const { user } = renderApp('/login', { signedIn: false })
  await fillLogin(user)
  expect(await screen.findByRole('alert')).toHaveTextContent('The backend doesn’t support accounts yet.')
})

test('registering checks the passwords, then signs the new user in', async () => {
  const { user } = renderApp('/register', { signedIn: false })
  await user.type(await screen.findByLabelText('Name'), 'New Person')
  await user.type(screen.getByLabelText('Email'), 'new@servicepulse.test')
  await user.type(screen.getByLabelText('Password'), 'long-enough')
  await user.type(screen.getByLabelText('Confirm password'), 'different')
  await user.click(screen.getByRole('button', { name: 'Create account' }))
  expect(await screen.findByText('The passwords don’t match')).toBeInTheDocument()

  await user.clear(screen.getByLabelText('Confirm password'))
  await user.type(screen.getByLabelText('Confirm password'), 'long-enough')
  await user.click(screen.getByRole('button', { name: 'Create account' }))
  expect(await screen.findByRole('heading', { name: 'Dashboard' })).toBeInTheDocument()
  expect(screen.getByText('New Person')).toBeInTheDocument()
})

test('registering with a used email shows the conflict', async () => {
  const { user } = renderApp('/register', { signedIn: false })
  await user.type(await screen.findByLabelText('Name'), 'Someone')
  await user.type(screen.getByLabelText('Email'), DEMO_USER.email.toUpperCase())
  await user.type(screen.getByLabelText('Password'), 'long-enough')
  await user.type(screen.getByLabelText('Confirm password'), 'long-enough')
  await user.click(screen.getByRole('button', { name: 'Create account' }))
  expect(await screen.findByRole('alert')).toHaveTextContent('already exists')
})

test('signing out clears the session and the way back', async () => {
  const { router, user } = renderApp('/nowhere')
  await user.click(await screen.findByRole('button', { name: 'Sign out' }))
  expect(await screen.findByRole('heading', { name: 'Sign in' })).toBeInTheDocument()
  expect(getToken()).toBeNull()
  expect(router.state.location.state).toEqual({ from: undefined })
})

test('an expired session returns to sign in and says why', async () => {
  server.use(http.get(`${API}/auth/me`, () => HttpResponse.json({ detail: 'Expired' }, { status: 401 })))
  renderApp('/')
  expect(await screen.findByText(/Your session has expired/)).toBeInTheDocument()
  expect(getToken()).toBeNull()
})

test('a server fault keeps the session and offers a retry', async () => {
  server.use(http.get(`${API}/auth/me`, () => HttpResponse.json({}, { status: 503 }), { once: true }))
  const { user } = renderApp('/')
  await user.click(await screen.findByRole('button', { name: 'Try again' }))
  expect(await screen.findByRole('heading', { name: 'Dashboard' })).toBeInTheDocument()
})

test('signed-in users skip the login page, and unknown addresses are explained', async () => {
  const { router } = renderApp('/login')
  await waitFor(() => expect(router.state.location.pathname).toBe('/'))
  await router.navigate('/nope')
  expect(await screen.findByRole('heading', { name: 'Page not found' })).toBeInTheDocument()
})
