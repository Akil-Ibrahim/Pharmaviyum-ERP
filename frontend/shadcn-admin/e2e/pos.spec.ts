import { expect, test } from '@playwright/test'

const medicine = {
  id: 101,
  name: 'Amoxicillin 500 mg',
  sku: 'AMOX-500-CAP',
  dosage_strength: '500 mg',
  dosage_form: 'Capsule',
  units_per_pack: 20,
  manufacturer: 'Pharma Labs',
  inn_name: 'Amoxicillin',
  gtin: '0484000000101',
  barcode: '0484000000101',
  price: 8.25,
  stock: 12,
}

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

  await page.route('**/api/v1/pos/products/search**', async (route) => {
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify([medicine]),
    })
  })

  await page.route('**/api/v1/pos/products/101/lots**', async (route) => {
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify([
        {
          inventory_id: 501,
          lot_number: 'AMX-2026-01',
          expiry_date: '2027-06-30',
          quantity: 12,
          reserved_quantity: 0,
          available_quantity: 12,
          expiry_date_missing: false,
        },
      ]),
    })
  })

  await page.goto('/pos')
  await expect(
    page.getByRole('heading', { name: 'Point of sale' })
  ).toBeVisible()
  await expect(
    page.getByRole('heading', { name: 'Find a medicine' })
  ).toBeVisible()
  await page.getByRole('textbox', { name: 'Search pharmacy medicines' }).fill('Amoxicillin')
  await expect(page.getByRole('option', { name: /Amoxicillin 500 mg/ })).toBeVisible()
}

test.describe('Pharmacy POS workspace', () => {
  test('loads the live catalogue and adds a medicine to the current sale', async ({
    page,
  }, testInfo) => {
    await openPos(page)

    await expect(page.getByText('12 available')).toBeVisible()
    await page.getByRole('option', { name: /Amoxicillin 500 mg/ }).click()

    await expect(
      page.getByRole('heading', { name: 'Current sale' })
    ).toBeVisible()
    await expect(page.getByText('Lot AMX-2026-01')).toBeVisible()
    await expect(page.getByText('Expiry not recorded')).toHaveCount(0)
    await expect(page.getByText('8.25', { exact: true }).first()).toBeVisible()

    await testInfo.attach('pos-catalogue-and-cart.png', {
      body: await page.screenshot({ fullPage: true }),
      contentType: 'image/png',
    })
  })

  test('blocks underpayment and confirms a cash sale with a receipt', async ({
    page,
  }, testInfo) => {
    await openPos(page)
    await page.getByRole('option', { name: /Amoxicillin 500 mg/ }).click()

    let checkoutPayload: Record<string, unknown> | null = null
    await page.route('**/api/v1/pos/checkout', async (route) => {
      checkoutPayload = route.request().postDataJSON()
      await route.fulfill({
        status: 201,
        contentType: 'application/json',
        body: JSON.stringify({
          id: 9001,
          receipt_number: 'POS-2026-000901',
          pharmacy_id: 1,
          subtotal: '8.25',
          discount_total: '0.00',
          total: '8.25',
          status: 'completed',
          created_at: '2026-11-29T16:00:00Z',
          completed_at: '2026-11-29T16:00:02Z',
          items: [
            {
              id: 1,
              product_id: 101,
              product_name: 'Amoxicillin 500 mg',
              sku: 'AMOX-500-CAP',
              quantity: 1,
              unit_price: '8.25',
              line_total: '8.25',
              allocations: [],
            },
          ],
          payments: [],
          cash_change: '1.75',
        }),
      })
    })

    const confirmButton = page.getByRole('button', {
      name: 'Confirm cash payment',
    })
    await expect(confirmButton).toBeDisabled()

    await page.getByLabel('Cash received').fill('8.00')
    await expect(confirmButton).toBeDisabled()

    await page.getByLabel('Cash received').fill('10.00')
    await expect(confirmButton).toBeEnabled()
    await expect(page.getByText('1.75', { exact: true })).toBeVisible()
    await confirmButton.click()

    await expect(
      page.getByRole('heading', { name: 'Sale completed' })
    ).toBeVisible()
    await expect(page.getByText('POS-2026-000901')).toBeVisible()
    await expect(page.getByText('Change', { exact: true })).toBeVisible()
    expect(checkoutPayload).toMatchObject({
      pharmacy_id: 1,
      discount_total: 0,
      payment_method: 'cash',
      cash_received: 10,
      items: [{ product_id: 101, quantity: 1 }],
    })

    await testInfo.attach('pos-completed-sale.png', {
      body: await page.screenshot({ fullPage: true }),
      contentType: 'image/png',
    })
  })
})
