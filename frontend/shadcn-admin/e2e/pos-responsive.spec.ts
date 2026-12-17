import { expect, test } from '@playwright/test'

const viewports = [
  { name: 'Full HD desktop', width: 1920, height: 1080 },
  { name: 'standard desktop', width: 1440, height: 900 },
  { name: 'compact desktop', width: 1366, height: 768 },
  { name: 'small desktop', width: 1280, height: 800 },
  { name: 'tablet portrait', width: 768, height: 1024 },
  { name: 'mobile', width: 390, height: 844 },
] as const

async function openPos(page: import('@playwright/test').Page) {
  await page.addInitScript(() => {
    document.cookie =
      'thisisjustarandomstring=%22playwright-test-token%22; path=/; SameSite=Lax'
  })

  await page.route('**/api/v1/pharmacies', async (route) => {
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify([{ id: 1, name: 'Central Pharmacy', code: 'CENTRAL' }]),
    })
  })

  await page.goto('/pos')

  await expect(
    page.getByRole('heading', { name: 'Point of sale' })
  ).toBeVisible()
  await expect(
    page.getByRole('textbox', { name: 'Search pharmacy medicines' })
  ).toBeVisible()
  await expect(
    page.getByRole('heading', { name: 'Current sale' })
  ).toBeVisible()
}

for (const viewport of viewports) {
  test(`POS layout has no horizontal overflow at ${viewport.name} (${viewport.width}×${viewport.height})`, async ({
    page,
  }) => {
    await page.setViewportSize({
      width: viewport.width,
      height: viewport.height,
    })

    await openPos(page)

    const dimensions = await page.evaluate(() => {
      const root = document.documentElement
      const main = document.querySelector('main.pharmacy-pos-page')

      return {
        viewportWidth: window.innerWidth,
        documentWidth: root.scrollWidth,
        mainClientWidth: main?.clientWidth ?? 0,
        mainScrollWidth: main?.scrollWidth ?? 0,
      }
    })

    expect(
      dimensions.documentWidth,
      `Document overflows horizontally: ${JSON.stringify(dimensions)}`
    ).toBeLessThanOrEqual(dimensions.viewportWidth)

    expect(
      dimensions.mainScrollWidth,
      `POS workspace overflows horizontally: ${JSON.stringify(dimensions)}`
    ).toBeLessThanOrEqual(dimensions.mainClientWidth)
  })
}
