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
  testWithEvidence('renders the empty Dashboard without requesting analytics', async ({ page }, testInfo) => {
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
        body: JSON.stringify({}),
      })
    })

    await page.goto('/')
    await expect(page.getByRole('heading', { name: 'Dashboard', exact: true })).toBeVisible()
    await expect(page.getByRole('heading', { name: 'No dashboard widgets yet' })).toBeVisible()
    await expect(page.getByText(
      'Dashboard insights will appear here when widgets are enabled. Use the sidebar to continue with pharmacy operations.'
    )).toBeVisible()
    if (testInfo.project.name === 'mobile-chromium') {
      await page.getByRole('button', { name: 'Toggle navigation sidebar' }).click()
    }
    await expect(page.getByRole('link', { name: 'Dashboard' })).toBeVisible()
    await expect(page.getByText('Sales revenue', { exact: true })).toHaveCount(0)
    await expect(page.getByText('Active patients', { exact: true })).toHaveCount(0)
    expect(summaryRequests).toBe(0)
  })
})
