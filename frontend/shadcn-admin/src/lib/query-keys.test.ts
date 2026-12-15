import { describe, expect, it } from 'vitest'
import { dashboardQueryKeys } from './query-keys'

describe('dashboardQueryKeys', () => {
  it('uses a stable context key', () => {
    expect(dashboardQueryKeys.context).toEqual(['dashboard-pharmacy-context'])
  })

  it('scopes dashboard summaries by pharmacy and reporting period', () => {
    expect(dashboardQueryKeys.summary.byPharmacy(42, 30)).toEqual([
      'pharmacy-dashboard-summary',
      42,
      30,
    ])
  })

  it('exposes a prefix that invalidates every pharmacy and reporting period', () => {
    const prefix = dashboardQueryKeys.summary.all
    const summaryKey = dashboardQueryKeys.summary.byPharmacy(42, 7)

    expect(summaryKey.slice(0, prefix.length)).toEqual(prefix)
  })
})
