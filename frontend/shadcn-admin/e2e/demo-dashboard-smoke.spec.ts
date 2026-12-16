import { expect, test } from '@playwright/test'

test('renders the deployed pharmacy Dashboard placeholder at desktop size', async ({ page }) => {
  const pageErrors: string[] = []
  page.on('pageerror', (error) => pageErrors.push(error.message))
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.addInitScript(() => {
    document.cookie =
      'thisisjustarandomstring=%22playwright-test-token%22; path=/; SameSite=Lax'
  })

  await page.goto('/', { waitUntil: 'domcontentloaded' })
  await expect(page.getByRole('heading', { name: 'Dashboard', exact: true })).toBeVisible({
    timeout: 15_000,
  })
  await expect(
    page.getByText('The dashboard is being redesigned. The new pharmacy overview will appear here.')
  ).toBeVisible({ timeout: 15_000 })
  await expect(page.getByText('Sales · Last 30 days')).toHaveCount(0)
  expect(pageErrors, 'Dashboard placeholder must not throw browser runtime errors').toEqual([])

  const layout = await page.evaluate(() => ({
    viewportHeight: window.innerHeight,
    documentHeight: document.documentElement.scrollHeight,
  }))
  expect(
    layout.documentHeight,
    `Dashboard placeholder should fit within a 1440×900 viewport: ${JSON.stringify(layout)}`
  ).toBeLessThanOrEqual(layout.viewportHeight)
})
