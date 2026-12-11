import { expect, test } from '@playwright/test'

const products = [
  {
    id: 1,
    name: 'Amoxicillin 500 mg capsules',
    sku: 'AMX-500',
    description: null,
    dosage_strength: '500 mg',
    dosage_form: 'Capsule',
    units_per_pack: 20,
    manufacturer: 'Example Pharma',
    inn_name: 'Amoxicillin',
    gtin: '04800000000001',
    barcode: '480000000001',
    regulatory_id: null,
    medicinal_product_id: 101,
    is_active: true,
  },
  {
    id: 2,
    name: 'Paracetamol 500 mg tablets',
    sku: 'PCM-500',
    description: null,
    dosage_strength: '500 mg',
    dosage_form: 'Tablet',
    units_per_pack: 10,
    manufacturer: 'Example Labs',
    inn_name: 'Paracetamol',
    gtin: '04800000000002',
    barcode: '480000000002',
    regulatory_id: null,
    medicinal_product_id: null,
    is_active: true,
  },
]

test.describe('Sellable product catalog table', () => {
  test.beforeEach(async ({ page }) => {
    await page.addInitScript(() => {
      document.cookie =
        'thisisjustarandomstring=%22playwright-test-token%22; path=/; SameSite=Lax'
    })
    await page.route('**/api/v1/products/**', async (route) => {
      const url = new URL(route.request().url())
      if (url.pathname.endsWith('/search')) {
        const query = (url.searchParams.get('q') ?? '').toLowerCase()
        const result = products.filter((product) =>
          [product.name, product.sku, product.inn_name ?? '']
            .join(' ')
            .toLowerCase()
            .includes(query)
        )
        await route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify(result),
        })
        return
      }
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify(products),
      })
    })
  })

  test('renders API-backed medicine identifiers and shared table controls', async ({
    page,
  }) => {
    await page.goto('/products')

    await expect(
      page.getByRole('heading', { name: 'Products', exact: true })
    ).toBeVisible()
    await expect(page.getByText('Amoxicillin 500 mg capsules')).toBeVisible()
    await expect(page.getByText('Paracetamol 500 mg tablets')).toBeVisible()
    await expect(page.getByText('Amoxicillin').first()).toBeVisible()
    await expect(page.getByText('480000000001')).toBeVisible()
    await expect(page.getByRole('button', { name: /View|Toggle columns/ })).toBeVisible()
    await expect(page.getByRole('combobox', { name: 'Rows per page' })).toBeVisible()
    await expect(
      page.getByText(/does not represent inventory availability/i)
    ).toBeVisible()
  })

  test('preserves a trailing space while typing a multiword server search', async ({
    page,
  }) => {
    let searchRequest: string | null = null
    page.on('request', (request) => {
      const url = new URL(request.url())
      if (url.pathname.endsWith('/search')) {
        searchRequest = url.searchParams.get('q')
      }
    })

    await page.goto('/products')
    const search = page.getByRole('textbox', { name: 'Search table' })
    await search.fill('Amoxicillin ')
    await expect(search).toHaveValue('Amoxicillin ')
    await search.pressSequentially('500')
    await expect(search).toHaveValue('Amoxicillin 500')
    await expect.poll(() => searchRequest).toBe('Amoxicillin 500')
  })

  test('uses the server catalog search instead of filtering only the first page', async ({
    page,
  }) => {
    let searchRequest: string | null = null
    page.on('request', (request) => {
      const url = new URL(request.url())
      if (url.pathname.endsWith('/search')) {
        searchRequest = url.searchParams.get('q')
      }
    })

    await page.goto('/products')
    await page.getByRole('textbox', { name: 'Search table' }).fill('Amoxicillin')

    await expect(page.getByText('Amoxicillin 500 mg capsules')).toBeVisible()
    await expect(page.getByText('Paracetamol 500 mg tablets')).toHaveCount(0)
    await expect.poll(() => searchRequest).toBe('Amoxicillin')
  })
})
