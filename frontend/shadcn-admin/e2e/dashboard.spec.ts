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

testWithEvidence.describe('Pharmacy dashboard', () => {
  testWithEvidence('renders the reference dashboard with live API-backed metrics', async ({ page }, testInfo) => {
    if (testInfo.project.name === 'chromium') {
      await page.setViewportSize({ width: 1440, height: 900 })
    }
    let requestedPeriod: string | null = null
    let requestedPharmacyId: string | null = null
    await page.addInitScript(() => {
      document.cookie =
        'thisisjustarandomstring=%22playwright-test-token%22; path=/; SameSite=Lax'
    })

    await page.route('**/api/v1/dashboard/context', async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          pharmacies: [{ id: 42, name: 'Main Pharmacy' }],
        }),
      })
    })

    await page.route('**/api/v1/dashboard/summary**', async (route) => {
      const params = new URL(route.request().url()).searchParams
      requestedPeriod = params.get('period_days')
      requestedPharmacyId = params.get('pharmacy_id')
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

    await page.goto('/')
    const skipToMain = page.getByRole('link', { name: 'Skip to Main' })
    await expect(skipToMain).toHaveAttribute('href', '#content')
    await skipToMain.focus()
    await expect(skipToMain).toBeFocused()
    await skipToMain.press('Enter')
    await expect(page.locator('#content')).toBeFocused()
    await expect(page.getByRole('heading', { name: 'Dashboard', exact: true })).toBeVisible()
    await expect(page.getByRole('button', { name: 'Open theme settings' })).toHaveCount(0)
    await expect(page.getByText('Sales · Last 30 days')).toBeVisible()
    await expect.poll(() => requestedPeriod).toBe('30')
    await expect.poll(() => requestedPharmacyId).toBe('42')
    await expect(page.getByText('24,780')).toBeVisible()
    await expect(page.getByText('76', { exact: true })).toBeVisible()
    await expect(page.getByText('Patients with purchases')).toBeVisible()
    await expect(page.getByText('Completed receipts', { exact: true })).toBeVisible()
    await expect(page.getByText('Healthy stock', { exact: true })).toBeVisible()
    await expect(page.getByText('235', { exact: true })).toBeVisible()
    await expect(page.getByText('Stock Health', { exact: true })).toBeVisible()
    await expect(page.getByText('Median Stock Cover')).toBeVisible()
    await expect(page.getByRole('img', { name: 'Median Stock Cover: 42 Days' })).toBeVisible()
    await expect(page.getByText('Expiry Profile', { exact: true })).toBeVisible()
    await expect(page.getByText('Omeprazole 20mg')).toBeVisible()
    await expect(page.getByText('Recent Activity')).toBeVisible()
    await expect(page.getByText('Sale completed')).toBeVisible()
    await expect(page.getByText('Amoxicillin 500mg')).toBeVisible()
    await expect(page.getByText('New patient registered')).toBeVisible()

    if (testInfo.project.name === 'chromium') {
      const layoutMetrics = await page.evaluate(() => {
        const describe = (element: Element | null) => {
          if (!element) return null
          const rect = element.getBoundingClientRect()
          const style = getComputedStyle(element)
          return {
            top: Math.round(rect.top),
            bottom: Math.round(rect.bottom),
            height: Math.round(rect.height),
            scrollHeight: element.scrollHeight,
            clientHeight: element.clientHeight,
            minHeight: style.minHeight,
            heightStyle: style.height,
            flex: style.flex,
            overflowY: style.overflowY,
          }
        }
        return {
          viewportHeight: window.innerHeight,
          document: describe(document.documentElement),
          body: describe(document.body),
          sidebarInset: describe(document.querySelector('[data-slot="sidebar-inset"]')),
          main: describe(document.querySelector('main[data-layout="fixed"]')),
          dashboard: describe(document.querySelector('.pharmaviyum-dashboard')),
          footer: describe(document.querySelector('.pharmaviyum-dashboard footer')),
        }
      })
      expect(
        layoutMetrics.document?.scrollHeight,
        `Dashboard should fit within a 1440×900 desktop viewport without page scrolling: ${JSON.stringify(layoutMetrics)}`
      ).toBeLessThanOrEqual(layoutMetrics.viewportHeight)
    }

    await page.getByRole('combobox', { name: 'Reporting period' }).click()
    await page.getByRole('option', { name: 'Last 7 days' }).click()
    await expect(page.getByText('Sales · Last 7 days')).toBeVisible()
    await expect.poll(() => requestedPeriod).toBe('7')
  })
  testWithEvidence('does not report a healthy reorder state after a non-retryable API error', async ({ page }) => {
    await page.addInitScript(() => {
      document.cookie =
        'thisisjustarandomstring=%22playwright-test-token%22; path=/; SameSite=Lax'
    })

    await page.route('**/api/v1/dashboard/context', async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          pharmacies: [{ id: 42, name: 'Main Pharmacy' }],
        }),
      })
    })

    await page.route('**/api/v1/dashboard/summary**', async (route) => {
      await route.fulfill({
        status: 422,
        contentType: 'application/json',
        body: JSON.stringify({ detail: 'Dashboard temporarily unavailable' }),
      })
    })

    const dashboardResponse = page.waitForResponse((response) =>
      response.url().includes('/api/v1/dashboard/summary')
    )
    await page.goto('/')
    expect((await dashboardResponse).status()).toBe(422)
    await expect(page.getByText('Reorder attention is unavailable. Retry the dashboard request.')).toBeVisible()
    await expect(page.getByText('No reorder alerts')).toHaveCount(0)
    await expect(page.getByText('Recent activity is unavailable. Retry the dashboard request.')).toBeVisible()
    await expect(page.getByText('No recent activity')).toHaveCount(0)
  })

  testWithEvidence('requires an explicit choice when the user has multiple pharmacy memberships', async ({ page }) => {
    await page.addInitScript(() => {
      document.cookie =
        'thisisjustarandomstring=%22playwright-test-token%22; path=/; SameSite=Lax'
    })
    await page.route('**/api/v1/dashboard/context', async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          pharmacies: [
            { id: 42, name: 'Main Pharmacy' },
            { id: 84, name: 'Second Pharmacy' },
          ],
        }),
      })
    })

    let requestedPharmacyId: string | null = null
    let summaryRequestCount = 0
    await page.route('**/api/v1/dashboard/summary**', async (route) => {
      summaryRequestCount += 1
      requestedPharmacyId = new URL(route.request().url()).searchParams.get('pharmacy_id')
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          as_of: '2026-12-05T12:00:00Z',
          timezone: 'Europe/Kyiv',
          sales: {
            today: 0, revenue_30d: 0, previous_revenue_30d: 0,
            revenue_growth_30d: null,
            selected_period: { days: 30, revenue: 0, previous_revenue: 0, growth_pct: null, orders: 0, average_order_value: 0 },
            average_order_value_30d: 0, orders_30d: 0, daily_revenue: [], by_category: [],
          },
          revenue: { month: 0 }, orders: { month: 0, completed_month: 0 }, prescriptions: { month: 0 },
          reorder_attention: [],
          attention: { stockout_items: 0, near_expiry_value: 0, slow_moving_items: 0, slow_moving_stock_value: 0, slow_moving: [] },
          inventory: {
            retail_value: 0, items: 0, tracked_skus: 0, low_stock: 0, stock_health_pct: null,
            expiry_health_pct: null, days_on_hand: null, demand_30d_packs: 0, expired_value: 0,
            expiry_tracked: 0, missing_expiry: 0, expired: 0, critical_expiry: 0, warning_expiry: 0,
            extended_expiry: 0, expiry_red: 0, expiry_yellow: 0, expiry_green: 0,
          },
          patients: { active: 0, with_purchases_in_period: 0 }, recent_activity: [],
        }),
      })
    })

    await page.goto('/')
    await expect(page.getByText('Select a pharmacy', { exact: true })).toBeVisible()
    await expect.poll(() => summaryRequestCount).toBe(0)
    await page.getByRole('combobox', { name: 'Select pharmacy' }).click()
    await page.getByRole('option', { name: 'Second Pharmacy' }).click()
    await expect.poll(() => requestedPharmacyId).toBe('84')
    await expect(page.getByText('Pharmaviyum · Pharmacy operations dashboard')).toBeVisible()
  })


})
