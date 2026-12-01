import { expect, test } from '@playwright/test'

type BrowserEvidence = {
  consoleErrors: string[]
  pageErrors: string[]
  failedRequests: string[]
}

const testWithEvidence = test.extend({
  page: async ({ page }, use, testInfo) => {
    const evidence: BrowserEvidence = {
      consoleErrors: [],
      pageErrors: [],
      failedRequests: [],
    }

    page.on('console', (message) => {
      if (message.type() === 'error') evidence.consoleErrors.push(message.text())
    })
    page.on('pageerror', (error) => evidence.pageErrors.push(error.message))
    page.on('requestfailed', (request) => {
      evidence.failedRequests.push(
        [request.method(), request.url(), request.failure()?.errorText ?? 'request failed'].join(' ')
      )
    })

    // Playwright fixture lifecycle callback, not a React Hook.
    // eslint-disable-next-line react-hooks/rules-of-hooks
    await use(page)

    const result = {
      schemaVersion: '1.0',
      runId: [
        process.env.GITHUB_RUN_ID ?? 'local',
        testInfo.project.name,
        testInfo.testId,
        'retry-' + testInfo.retry,
      ].join(':'),
      scenarioId: testInfo.titlePath
        .join('.')
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-'),
      testId: testInfo.testId,
      title: testInfo.title,
      status: testInfo.status ?? 'unknown',
      expectedStatus: testInfo.expectedStatus,
      retry: testInfo.retry,
      durationMs: testInfo.duration,
      finalUrl: page.url(),
      evidence,
    }

    await testInfo.attach('agentic-test-result.json', {
      body: Buffer.from(JSON.stringify(result, null, 2)),
      contentType: 'application/json',
    })
  },
})

testWithEvidence.describe('Dashboard access control', () => {
  testWithEvidence('redirects unauthenticated visitors to sign-in', async ({ page }) => {
    await page.goto('/')
    await expect(page).toHaveURL(new RegExp('/sign-in(?:\\?.*)?$'))
    await expect(page.getByText('Sign in to Pharmaviyum')).toBeVisible()
    await expect(page.getByRole('textbox', { name: 'Login' })).toBeVisible()
    await expect(page.getByLabel('Password')).toBeVisible()
  })
})

testWithEvidence.describe('Pharmacy Intelligence Dashboard', () => {
  testWithEvidence('loads tenant-scoped summary and renders the pharmacy dashboard', async ({ page }, testInfo) => {
    await page.addInitScript(() => {
      document.cookie =
        'thisisjustarandomstring=%22playwright-test-token%22; path=/; SameSite=Lax'
    })

    let summaryRequests = 0
    await page.route('**/api/v1/dashboard/summary', async (route) => {
      summaryRequests += 1
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          as_of: '2026-12-01T12:00:00+00:00',
          timezone: 'UTC',
          patients: { active: 0 },
          sales: {
            today: 0,
            revenue_30d: 0,
            previous_revenue_30d: 0,
            revenue_growth_30d: null,
            average_order_value_30d: 0,
            orders_30d: 0,
            daily_revenue: [],
            by_category: [],
          },
          top_products: [],
          revenue: { month: 0 },
          orders: { month: 0, completed_month: 0 },
          prescriptions: { month: 0 },
          reorder_attention: [],
          attention: {
            stockout_items: 0,
            near_expiry_value: 0,
            slow_moving_items: 0,
            slow_moving_stock_value: 0,
            slow_moving: [],
          },
          inventory: {
            retail_value: 0,
            items: 0,
            tracked_skus: 0,
            low_stock: 0,
            stock_health_pct: null,
            expiry_health_pct: null,
            days_on_hand: null,
            demand_30d_packs: 0,
            expired_value: 0,
            expiry_tracked: 0,
            missing_expiry: 0,
            expired: 0,
            critical_expiry: 0,
            warning_expiry: 0,
            extended_expiry: 0,
            expiry_red: 0,
            expiry_yellow: 0,
            expiry_green: 0,
          },
        }),
      })
    })

    await page.goto('/')
    await expect(page.getByRole('heading', { name: 'Dashboard', exact: true })).toBeVisible()
    await expect(page.getByText('Pharmacy performance')).toBeVisible()
    await expect(page.getByText("Today's Revenue", { exact: true })).toBeVisible()
    await expect(page.getByText('Gross Profit', { exact: true }).first()).toBeVisible()
    await expect(page.getByRole('heading', { name: 'Workflow Operations Center', exact: true })).toBeVisible()
    await expect(page.getByRole('heading', { name: 'Mortarium AI Quality', exact: true })).toBeVisible()
    await expect(page.getByText('Revenue Trend')).toBeVisible()
    const compactKpis = page.locator('.dashboard-kpi-card')
    await expect(compactKpis).toHaveCount(4)
    await expect(compactKpis.first()).toBeVisible()
    const analyticsRegion = page.locator('[aria-labelledby="analytics-heading"]')
    const actionCenterRegion = page.locator('[aria-labelledby="action-center-heading"]')
    await expect(analyticsRegion).toBeVisible()
    await expect(actionCenterRegion).toBeVisible()
    const analyticsBox = await analyticsRegion.boundingBox()
    const actionCenterBox = await actionCenterRegion.boundingBox()
    expect(analyticsBox).not.toBeNull()
    expect(actionCenterBox).not.toBeNull()
    if (analyticsBox && actionCenterBox) {
      if (testInfo.project.name === 'mobile-chromium') {
        expect(actionCenterBox.y).toBeGreaterThan(analyticsBox.y + analyticsBox.height - 1)
      } else {
        expect(Math.abs(actionCenterBox.y - analyticsBox.y)).toBeLessThan(24)
        expect(actionCenterBox.x).toBeGreaterThan(analyticsBox.x)
      }
    }
    if (testInfo.project.name === 'mobile-chromium') {
      await page.getByRole('button', { name: 'Toggle navigation sidebar' }).click()
    }
    await expect(page.getByRole('link', { name: 'Dashboard' })).toBeVisible()
    await expect.poll(() => summaryRequests).toBeGreaterThan(0)
  })
})
