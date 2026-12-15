export const dashboardQueryKeys = {
  context: ['dashboard-pharmacy-context'] as const,
  summary: {
    all: ['pharmacy-dashboard-summary'] as const,
    byPharmacy: (pharmacyId: number | null, periodDays: number) =>
      ['pharmacy-dashboard-summary', pharmacyId, periodDays] as const,
  },
} as const
