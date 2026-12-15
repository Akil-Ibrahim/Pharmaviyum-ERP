import { describe, expect, it } from 'vitest'
import { render } from 'vitest-browser-react'
import { SkipToMain } from './skip-to-main'

describe('SkipToMain', () => {
  it('links to the authenticated layout main-content target', async () => {
    const { getByRole } = await render(<SkipToMain />)
    const link = getByRole('link', { name: 'Skip to Main' })

    await expect.element(link).toHaveAttribute('href', '#content')
  })
})
