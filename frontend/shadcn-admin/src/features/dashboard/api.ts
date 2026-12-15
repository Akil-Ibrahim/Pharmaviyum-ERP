import { apiFetch } from '@/lib/api-client'

export interface DashboardSummary {
  as_of: string
  timezone: string
  sales: {
    today: number
    revenue_30d: number
    previous_revenue_30d: number
    revenue_growth_30d: number | null
    selected_period: {
      days: 7 | 30 | 90 | 365
      revenue: number
      previous_revenue: number
      growth_pct: number | null
      orders: number
      average_order_value: number
    }
    average_order_value_30d: number
    orders_30d: number
    daily_revenue: { day: string; revenue: number }[]
    by_category: {
      category: string
      lines: number
      packs: number
      revenue: number
    }[]
  }
  revenue: { month: number }
  orders: { month: number; completed_month: number }
  prescriptions: { month: number }
  reorder_attention: {
    id: number
    name: string
    available_packs: number
    reorder_level: number
    packs_30d: number
    days_on_hand: number | null
    stock_value: number
  }[]
  attention: {
    stockout_items: number
    near_expiry_value: number
    slow_moving_items: number
    slow_moving_stock_value: number
    slow_moving: {
      id: number
      name: string
      packs_90d: number
      stock: number
      stock_value: number
    }[]
  }
  inventory: {
    retail_value: number
    items: number
    tracked_skus: number
    low_stock: number
    stock_health_pct: number | null
    expiry_health_pct: number | null
    days_on_hand: number | null
    demand_30d_packs: number
    expired_value: number
    expiry_tracked: number
    missing_expiry: number
    expired: number
    critical_expiry: number
    warning_expiry: number
    extended_expiry: number
    expiry_red: number
    expiry_yellow: number
    expiry_green: number
  }
  patients: { active: number; with_purchases_in_period: number }
  recent_activity: {
    id: string
    type: 'sale' | 'stock_updated' | 'patient_registered'
    title: string
    description: string | null
    occurred_at: string
    amount: number | null
  }[]
}

export type DashboardPeriod = 7 | 30 | 90 | 365

export interface DashboardPharmacy {
  id: number
  name: string
}

export interface DashboardContext {
  pharmacies: DashboardPharmacy[]
}

export function fetchDashboardContext(): Promise<DashboardContext> {
  return apiFetch<DashboardContext>('/api/v1/dashboard/context')
}

export function fetchDashboardSummary(
  pharmacyId: number,
  periodDays: DashboardPeriod = 30
): Promise<DashboardSummary> {
  const params = new URLSearchParams({
    pharmacy_id: String(pharmacyId),
    period_days: String(periodDays),
  })
  return apiFetch<DashboardSummary>(`/api/v1/dashboard/summary?${params.toString()}`)
}
