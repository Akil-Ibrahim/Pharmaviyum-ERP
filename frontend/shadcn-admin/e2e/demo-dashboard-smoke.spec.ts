import { expect, test } from '@playwright/test'

test('renders the deployed pharmacy Dashboard with desktop and mobile scrolling', async ({ page }) => {
  const pageErrors: string[] = []
  page.on('pageerror', (error) => pageErrors.push(error.message))
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.addInitScript(() => {
    document.cookie =
      'thisisjustarandomstring=%22playwright-test-token%22; path=/; SameSite=Lax'
  })

  await page.route('**/api/v1/dashboard/context', async (route) => {
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({ pharmacies: [{ id: 42, name: 'Main Pharmacy' }] }),
    })
  })

  await page.route('**/api/v1/dashboard/summary**', async (route) => {
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({
        as_of: '2026-12-05T12:00:00Z',
        timezone: 'Europe/Kyiv',
        sales: {
          today: 1250,
          revenue_30d: 24780,
          previous_revenue_30d: 22000,
          revenue_growth_30d: 12.6,
          selected_period: {
            days: 30,
            revenue: 24780,
            previous_revenue: 22000,
            growth_pct: 12.6,
            orders: 101,
            average_order_value: 245.5,
          },
          average_order_value_30d: 245.5,
          orders_30d: 101,
          daily_revenue: [
            { day: '2026-11-30', revenue: 780 },
            { day: '2026-12-01', revenue: 920 },
            { day: '2026-12-02', revenue: 860 },
          ],
          by_category: [],
        },
        revenue: { month: 24780 },
        orders: { month: 101, completed_month: 101 },
        prescriptions: { month: 12 },
        reorder_attention: [
          {
            id: 1,
            name: 'Omeprazole 20mg',
            available_packs: 12,
            reorder_level: 20,
            packs_30d: 30,
            days_on_hand: 12,
            stock_value: 1200,
          },
        ],
        attention: {
          stockout_items: 2,
          near_expiry_value: 500,
          slow_moving_items: 0,
          slow_moving_stock_value: 0,
          slow_moving: [],
        },
        inventory: {
          retail_value: 56320,
          items: 1200,
          tracked_skus: 250,
          low_stock: 15,
          stock_health_pct: 92,
          expiry_health_pct: 92,
          days_on_hand: 42,
          demand_30d_packs: 800,
          expired_value: 0,
          expiry_tracked: 200,
          missing_expiry: 3,
          expired: 0,
          critical_expiry: 5,
          warning_expiry: 8,
          extended_expiry: 187,
          expiry_red: 5,
          expiry_yellow: 8,
          expiry_green: 187,
        },
        patients: { active: 3842, with_purchases_in_period: 76 },
        recent_activity: [
          {
            id: 'sale:1245',
            type: 'sale',
            title: 'Sale completed',
            description: null,
            occurred_at: '2026-12-05T11:58:00Z',
            amount: 245.5,
          },
          {
            id: 'stock_updated:8',
            type: 'stock_updated',
            title: 'Stock updated',
            description: 'Amoxicillin 500mg',
            occurred_at: '2026-12-05T11:55:00Z',
            amount: null,
          },
          {
            id: 'patient_registered:42',
            type: 'patient_registered',
            title: 'New patient registered',
            description: null,
            occurred_at: '2026-12-05T11:50:00Z',
            amount: null,
          },
        ],
      }),
    })
  })

  const contextResponsePromise = page.waitForResponse((response) =>
    response.url().includes('/api/v1/dashboard/context')
  )
  const summaryResponsePromise = page.waitForResponse((response) =>
    response.url().includes('/api/v1/dashboard/summary')
  )

  await page.goto('/', { waitUntil: 'domcontentloaded' })

  const contextResponse = await contextResponsePromise
  expect(contextResponse.status(), 'Dashboard context API response').toBe(200)
  expect(await contextResponse.json()).toEqual({
    pharmacies: [{ id: 42, name: 'Main Pharmacy' }],
  })

  const summaryResponse = await summaryResponsePromise
  expect(summaryResponse.status(), 'Dashboard summary API response').toBe(200)
  const summaryPayload = await summaryResponse.json()
  expect(summaryPayload.sales.selected_period.revenue).toBe(24780)
  expect(summaryPayload.sales.selected_period.days).toBe(30)
  expect(summaryResponse.url()).toContain('pharmacy_id=42')
  expect(summaryResponse.url()).toContain('period_days=30')

  await expect(page.getByRole('heading', { name: 'Dashboard', exact: true })).toBeVisible({ timeout: 15_000 })
  await expect(page.getByText('Sales · Last 30 days')).toBeVisible({ timeout: 15_000 })
  // Intl.NumberFormat follows the browser locale; accept comma, regular-space and
  // non-breaking-space grouping separators without weakening the numeric value.
  await expect(page.locator('[aria-label="Sales key performance indicators"]')).toContainText(
    /24[\s,\u00a0\u202f]780(?:[.,]00)?/,
    { timeout: 15_000 }
  )
  expect(pageErrors, 'Dashboard must not throw browser runtime errors').toEqual([])
  await expect(page.getByText('Patients with purchases')).toBeVisible()
  await expect(page.getByText('Completed receipts', { exact: true })).toBeVisible()
  await expect(page.getByText('Stock Health', { exact: true })).toBeVisible()
  await expect(page.getByText('Expiry Profile', { exact: true })).toBeVisible()
  await expect(page.getByText('Recent Activity')).toBeVisible()
  await expect(page.getByText('Sale completed')).toBeVisible()

  const dashboardMain = page.locator('main[data-layout="fixed"]')
  const desktopScroll = await dashboardMain.evaluate((element) => ({
    clientHeight: element.clientHeight,
    scrollHeight: element.scrollHeight,
    overflowY: getComputedStyle(element).overflowY,
    scrollWidth: element.scrollWidth,
    clientWidth: element.clientWidth,
  }))
  expect(desktopScroll.overflowY).toBe('auto')
  expect(desktopScroll.scrollHeight).toBeGreaterThan(desktopScroll.clientHeight)
  expect(desktopScroll.scrollWidth).toBeLessThanOrEqual(desktopScroll.clientWidth)

  await page.setViewportSize({ width: 390, height: 844 })
  await expect(page.getByRole('heading', { name: 'Dashboard', exact: true })).toBeVisible()
  const mobileScroll = await dashboardMain.evaluate((element) => ({
    clientHeight: element.clientHeight,
    scrollHeight: element.scrollHeight,
    overflowY: getComputedStyle(element).overflowY,
    scrollWidth: element.scrollWidth,
    clientWidth: element.clientWidth,
  }))
  expect(mobileScroll.overflowY).toBe('auto')
  expect(mobileScroll.scrollHeight).toBeGreaterThan(mobileScroll.clientHeight)
  expect(mobileScroll.scrollWidth).toBeLessThanOrEqual(mobileScroll.clientWidth)
  await dashboardMain.evaluate((element) => {
    element.scrollTo({ top: element.scrollHeight, behavior: 'instant' })
  })
  await expect(page.getByText('Recent Activity')).toBeVisible()
})
