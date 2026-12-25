import AxeBuilder from '@axe-core/playwright'
import { expect, test, type Page } from '@playwright/test'

import { open, PAGES, startSignedIn } from './helpers'

async function accessibilityProblems(page: Page) {
  const { violations } = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'best-practice'])
    .analyze()
  return violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(' ')).join(' | ')}`)
}

for (const theme of ['light', 'dark'] as const) {
  for (const [path, heading] of PAGES) {
    test(`${path} has no accessibility problems or console errors, ${theme}`, async ({ page }) => {
      const errors: string[] = []
      page.on('console', (message) => message.type() === 'error' && errors.push(message.text()))
      page.on('pageerror', (error) => errors.push(error.message))
      await startSignedIn(page, theme)
      await open(page, path, heading)
      expect(await accessibilityProblems(page)).toEqual([])
      expect(errors).toEqual([])
    })
  }
}

test('login, register and an open dialog have no accessibility problems', async ({ page }) => {
  await open(page, '/login', 'Sign in')
  expect(await accessibilityProblems(page)).toEqual([])
  await page.getByRole('button', { name: 'Sign in' }).click()
  await expect(page.getByText('Enter your password')).toBeVisible()
  expect(await accessibilityProblems(page)).toEqual([])
  await open(page, '/register', 'Create an account')
  expect(await accessibilityProblems(page)).toEqual([])
  await startSignedIn(page)
  await open(page, '/maintenance', 'Maintenance')
  await page.getByRole('button', { name: 'New window' }).click()
  expect(await accessibilityProblems(page)).toEqual([])
})

for (const width of [320, 768, 1024, 1440]) {
  test(`no page scrolls sideways at ${width} px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 800 })
    await startSignedIn(page)
    for (const [path, heading] of PAGES) {
      await open(page, path, heading)
      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
      )
      expect(overflow, path).toBe(0)
    }
  })
}

test('the phone menu opens, moves between pages and closes', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 700 })
  await startSignedIn(page)
  await open(page, '/', 'Dashboard')
  await page.getByRole('button', { name: 'Open menu' }).click()
  const menu = page.getByRole('dialog', { name: 'Menu' })
  await menu.getByRole('link', { name: 'Incidents' }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'Incidents' })).toBeVisible()
  await expect(menu).toHaveCount(0)
})

test('a dialog keeps the keyboard inside and gives focus back', async ({ page }) => {
  await startSignedIn(page)
  await open(page, '/groups', 'Groups')
  const opener = page.getByRole('button', { name: 'New group' })
  await opener.focus()
  await page.keyboard.press('Enter')
  const dialog = page.getByRole('dialog', { name: 'New group' })
  await expect(dialog).toBeVisible()
  for (let i = 0; i < 12; i++) {
    await page.keyboard.press('Tab')
    // Focus may leave for the browser's own controls, but never for the page behind.
    const trapped = await page.evaluate(
      () => document.activeElement === document.body || !!document.activeElement?.closest('dialog'),
    )
    expect(trapped).toBe(true)
  }
  await page.keyboard.press('Escape')
  await expect(dialog).toHaveCount(0)
  await expect(opener).toBeFocused()
})

test('demo data is labelled on every page', async ({ page }) => {
  await open(page, '/login', 'Sign in')
  await expect(page.getByRole('complementary', { name: 'Demo data notice' })).toContainText(
    'not real monitoring results',
  )
  await startSignedIn(page)
  await open(page, '/analytics', 'Analytics')
  await expect(page.getByRole('complementary', { name: 'Demo data notice' })).toContainText(
    'not real monitoring results',
  )
})
