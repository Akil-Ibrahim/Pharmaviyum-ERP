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

testWithEvidence.describe('Dashboard placeholder', () => {
  testWithEvidence('renders the temporary redesign placeholder without requesting legacy dashboard data', async ({ page }) => {
    await page.addInitScript(() => {
      document.cookie =
        'thisisjustarandomstring=%22playwright-test-token%22; path=/; SameSite=Lax'
    })

    const legacyDashboardRequests: string[] = []
    page.on('request', (request) => {
      if (/\/api\/v1\/dashboard\/(context|summary)/.test(request.url())) {
        legacyDashboardRequests.push(request.url())
      }
    })

    await page.goto('/')
    await expect(page.getByRole('heading', { name: 'Dashboard', exact: true })).toBeVisible()
    await expect(
      page.getByText('The dashboard is being redesigned. The new pharmacy overview will appear here.')
    ).toBeVisible()
    await expect(page.getByText('Sales · Last 30 days')).toHaveCount(0)
    await expect(page.getByText('Recent Activity')).toHaveCount(0)
    await expect.poll(() => legacyDashboardRequests).toEqual([])
  })
})
