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
      if (message.type() === 'error') {
        evidence.consoleErrors.push(message.text())
      }
    })
    page.on('pageerror', (error) => {
      evidence.pageErrors.push(error.message)
    })
    page.on('requestfailed', (request) => {
      evidence.failedRequests.push(
        [
          request.method(),
          request.url(),
          request.failure()?.errorText ?? 'request failed',
        ].join(' ')
      )
    })

    // Playwright fixture lifecycle callback, not a React Hook.
    // eslint-disable-next-line react-hooks/rules-of-hooks
    await use(page)

    const runId = [
      process.env.GITHUB_RUN_ID ?? 'local',
      testInfo.project.name,
      testInfo.testId,
      `retry-${testInfo.retry}`,
    ].join(':')

    const result = {
      schemaVersion: '1.0',
      runId,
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
  testWithEvidence('redirects unauthenticated visitors to sign-in', async ({
    page,
  }) => {
    await page.goto('/')

    await expect(page).toHaveURL(/\/sign-in(?:\?.*)?$/)
    await expect(page.getByText('Sign in to Pharmaviyum')).toBeVisible()
    await expect(page.getByRole('textbox', { name: 'Login' })).toBeVisible()
    await expect(page.getByLabel('Password')).toBeVisible()
  })
})

testWithEvidence.describe('Dashboard analytics', () => {
  testWithEvidence('renders tenant dashboard metrics and inventory insights', async ({
    page,
  }) => {
    await page.addInitScript(() => {
      document.cookie =
        'thisisjustarandomstring=%22playwright-test-token%22; path=/; SameSite=Lax'
    })

    await page.route('**/api/v1/dashboard/summary', async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          as_of: '2026-11-29T12:00:00Z',
          timezone: 'UTC',
          patients: { active: 128 },
          sales: {
            today: 420,
            revenue_30d: 12500,
            previous_revenue_30d: 11000,
            revenue_growth_30d: 13.6,
            average_order_value_30d: 42,
            orders_30d: 297,
            daily_revenue: [
              { day: '2026-11-29', revenue: 420 },
              { day: '2026-11-28', revenue: 380 },
            ],
          },
          inventory: {
            retail_value: 84500,
            items: 420,
            tracked_skus: 390,
            low_stock: 12,
            stock_health_pct: 96.9,
            expiry_health_pct: 97.4,
            days_on_hand: 24.5,
            expiry_tracked: 380,
            missing_expiry: 3,
            expiry_red: 4,
            expiry_yellow: 6,
            expiry_green: 370,
            expired: 1,
            critical_expiry: 3,
            warning_expiry: 6,
          },
          attention: {
            stockout_items: 2,
            near_expiry_value: 950,
            slow_moving_items: 8,
            slow_moving_stock_value: 1200,
          },
          top_products: [
            {
              id: 1,
              name: 'Amoxicillin 500 mg',
              packs: 54,
              revenue: 2700,
              stock: 120,
            },
          ],
          reorder_attention: [
            {
              id: 2,
              name: 'Metformin 500 mg',
              available_packs: 4,
              reorder_level: 10,
              packs_30d: 30,
              days_on_hand: 4,
              stock_value: 80,
            },
          ],
        }),
      })
    })

    await page.goto('/')

    await expect(
      page.getByRole('heading', { name: 'Dashboard', exact: true })
    ).toBeVisible()
    await expect(page.getByText('Sales revenue', { exact: true })).toBeVisible()
    await expect(page.getByText('Active patients', { exact: true })).toBeVisible()
    await expect(
      page.getByText('Inventory retail value', { exact: true })
    ).toBeVisible()
    await expect(page.getByText('Stock health', { exact: true })).toBeVisible()
    await expect(
      page.getByText('Median stock cover', { exact: true })
    ).toBeVisible()
    await expect(
      page.getByText('Expiry-risk share', { exact: true })
    ).toBeVisible()
    await expect(
      page.getByRole('img', {
        name: 'Daily completed POS revenue for the last 30 days',
      })
    ).toBeVisible()
    await expect(page.getByText(/Missing date/)).toBeVisible()
    await expect(page.getByText('Amoxicillin 500 mg')).toBeVisible()
    await expect(page.getByText('Metformin 500 mg')).toBeVisible()
    await expect(
      page.getByRole('link', { name: 'Open Sale' })
    ).toHaveAttribute('href', '/pos')
  })
})
