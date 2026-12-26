import { expect, type Page } from '@playwright/test'

import { DEMO_USER } from '../src/mocks/db'

export const PAGES = [
  ['/', 'Dashboard'],
  ['/services', 'Services'],
  ['/services/new', 'New service'],
  ['/services/2', 'Checkout API'],
  ['/services/2/edit', 'Edit service'],
  ['/groups', 'Groups'],
  ['/checks', 'Check history'],
  ['/incidents', 'Incidents'],
  ['/incidents/5', 'Incident 5'],
  ['/analytics', 'Analytics'],
  ['/maintenance', 'Maintenance'],
  ['/notifications', 'Notifications'],
  ['/notifications?tab=rules', 'Notifications'],
  ['/notifications?tab=log', 'Notifications'],
  ['/nowhere', 'Page not found'],
] as const

/** Starts with a session, for tests that are not about signing in. */
export async function startSignedIn(page: Page, theme: 'light' | 'dark' = 'light') {
  await page.addInitScript((value) => {
    sessionStorage.setItem('servicepulse.token', 'demo-token-1')
    localStorage.setItem('servicepulse.theme', value)
  }, theme)
}

export async function open(page: Page, path: string, heading: string) {
  await page.goto(path)
  await expect(page.getByRole('heading', { level: 1, name: heading })).toBeVisible()
  await expect(page.getByText('Loading', { exact: false })).toHaveCount(0)
}

export async function signIn(page: Page) {
  await page.goto('/')
  await page.getByLabel('Email').fill(DEMO_USER.email)
  await page.getByLabel('Password').fill(DEMO_USER.password)
  await page.getByRole('button', { name: 'Sign in' }).click()
  await expect(page.getByRole('heading', { name: 'Dashboard' })).toBeVisible()
}
