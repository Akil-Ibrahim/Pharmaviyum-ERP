import { QueryClient } from '@tanstack/react-query'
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

  it('invalidates all pharmacy and reporting-period summaries through the shared prefix', async () => {
    const queryClient = new QueryClient()
    const mainPharmacyMonthly = dashboardQueryKeys.summary.byPharmacy(42, 30)
    const mainPharmacyWeekly = dashboardQueryKeys.summary.byPharmacy(42, 7)
    const otherPharmacyMonthly = dashboardQueryKeys.summary.byPharmacy(84, 30)

    queryClient.setQueryData(mainPharmacyMonthly, { revenue: 100 })
    queryClient.setQueryData(mainPharmacyWeekly, { revenue: 25 })
    queryClient.setQueryData(otherPharmacyMonthly, { revenue: 200 })

    await queryClient.invalidateQueries({
      queryKey: dashboardQueryKeys.summary.all,
    })

    expect(queryClient.getQueryState(mainPharmacyMonthly)?.isInvalidated).toBe(true)
    expect(queryClient.getQueryState(mainPharmacyWeekly)?.isInvalidated).toBe(true)
    expect(queryClient.getQueryState(otherPharmacyMonthly)?.isInvalidated).toBe(true)

    queryClient.clear()
  })
})
