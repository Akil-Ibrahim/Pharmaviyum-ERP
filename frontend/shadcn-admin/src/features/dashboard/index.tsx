import { useState } from 'react'
import {
  Activity,
  AlertTriangle,
  CalendarDays,
  CheckCircle2,
  Clock3,
  Package,
  RefreshCw,
  ShoppingCart,
  TrendingUp,
  UsersRound,
} from 'lucide-react'
import { useQuery } from '@tanstack/react-query'
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'
import { Main } from '@/components/layout/main'
import { ApiError } from '@/lib/api-error'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import {
  fetchDashboardContext,
  fetchDashboardSummary,
  type DashboardPeriod,
} from './api'
import './dashboard.css'

type MetricTone = 'green' | 'blue' | 'violet' | 'amber'

const toneStyles: Record<MetricTone, { icon: string; accent: string }> = {
  green: {
    icon: 'bg-chart-2/15 text-chart-2',
    accent: 'var(--chart-2)',
  },
  blue: {
    icon: 'bg-chart-3/15 text-chart-3',
    accent: 'var(--chart-3)',
  },
  violet: {
    icon: 'bg-chart-4/15 text-chart-4',
    accent: 'var(--chart-4)',
  },
  amber: {
    icon: 'bg-chart-5/15 text-chart-5',
    accent: 'var(--chart-5)',
  },
}

function formatNumber(value: number | null | undefined, maximumFractionDigits = 0) {
  if (value === null || value === undefined || !Number.isFinite(value)) return '—'
  return new Intl.NumberFormat(undefined, { maximumFractionDigits }).format(value)
}

function formatDate(value: string) {
  const dateOnly = value.length === 10 && value[4] === '-' && value[7] === '-'
  const date = dateOnly ? new Date(`${value}T12:00:00`) : new Date(value)
  return Number.isNaN(date.getTime())
    ? value
    : new Intl.DateTimeFormat(undefined, { month: 'short', day: 'numeric' }).format(date)
}

function fillRevenueDateGaps(rows: { day: string; revenue: number }[]) {
  if (rows.length < 2) return rows

  const firstRow = rows[0]
  const lastRow = rows[rows.length - 1]
  if (!firstRow || !lastRow) return rows

  const revenueByDay = new Map(rows.map((row) => [row.day, row.revenue]))
  const firstDay = new Date(`${firstRow.day}T00:00:00Z`)
  const lastDay = new Date(`${lastRow.day}T00:00:00Z`)
  if (Number.isNaN(firstDay.getTime()) || Number.isNaN(lastDay.getTime())) return rows

  const completeRows: { day: string; revenue: number }[] = []
  for (
    const day = new Date(firstDay);
    day <= lastDay;
    day.setUTCDate(day.getUTCDate() + 1)
  ) {
    const dateKey = day.toISOString().slice(0, 10)
    completeRows.push({ day: dateKey, revenue: revenueByDay.get(dateKey) ?? 0 })
  }
  return completeRows
}

function MetricCard({
  title,
  value,
  caption,
  icon: Icon,
  tone,
  change,
}: {
  title: string
  value: string
  caption: string
  icon: typeof ShoppingCart
  tone: MetricTone
  change?: number | null
}) {
  const styles = toneStyles[tone]
  return (
    <Card className='dashboard-metric-card'>
      <CardContent className='flex min-h-[88px] items-center gap-3 p-3 sm:p-4'>
        <span className={`grid size-14 shrink-0 place-items-center rounded-full ${styles.icon}`}>
          <Icon className='size-6' aria-hidden='true' />
        </span>
        <div className='min-w-0 flex-1'>
          <p className='text-xs font-medium text-muted-foreground'>{title}</p>
          <p className='mt-1 truncate text-2xl font-bold tracking-tight tabular-nums'>{value}</p>
          <div className='mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5'>
            {change !== undefined && change !== null ? (
              <span className={`inline-flex items-center gap-1 text-xs font-semibold ${change >= 0 ? 'text-chart-2' : 'text-destructive'}`}>
                <TrendingUp className={`size-3 ${change < 0 ? 'rotate-180' : ''}`} />
                {change > 0 ? '+' : ''}{formatNumber(change, 1)}%
              </span>
            ) : null}
            <span className='text-[11px] text-muted-foreground'>{caption}</span>
          </div>
        </div>
      </CardContent>
    </Card>
  )
}

function RingMetric({
  title,
  value,
  unit,
  percent,
  showRing = true,
  tone,
  details,
  segments,
  footer,
}: {
  title: string
  value: string
  unit: string
  percent: number | null
  showRing?: boolean
  tone: MetricTone
  details?: { label: string; value: string; color: string }[]
  segments?: { value: number; color: string }[]
  footer: string
}) {
  const normalized = percent === null ? 0 : Math.min(100, Math.max(0, percent))
  const accent = toneStyles[tone].accent
  const totalSegments = segments?.reduce((total, segment) => total + Math.max(0, segment.value), 0) ?? 0
  let segmentOffset = 0
  const segmentStops = segments?.filter((segment) => segment.value > 0).map((segment) => {
    const start = segmentOffset
    segmentOffset += (segment.value / totalSegments) * 100
    return `${segment.color} ${start}% ${segmentOffset}%`
  })
  const ringBackground = segmentStops?.length
    ? `conic-gradient(${segmentStops.join(', ')})`
    : `conic-gradient(${accent} ${normalized}%, var(--muted) 0)`
  return (
    <Card className='dashboard-panel-card h-full'>
      <CardHeader className='flex-row items-center justify-between space-y-0 pb-2'>
        <CardTitle className='flex items-center gap-2 text-sm'>
          <span className={`grid size-8 place-items-center rounded-lg ${toneStyles[tone].icon}`}>
            {tone === 'green' ? <Package className='size-4' /> : tone === 'blue' ? <CalendarDays className='size-4' /> : <AlertTriangle className='size-4' />}
          </span>
          {title}
        </CardTitle>
      </CardHeader>
      <CardContent>
        <div className='flex min-h-[108px] items-center justify-center gap-4'>
          <div
            className={`dashboard-ring ${showRing ? '' : 'dashboard-ring--value'}`}
            style={showRing ? { background: ringBackground } : undefined}
            role='img'
            aria-label={showRing && percent !== null ? `${title}: ${formatNumber(percent, 1)} percent` : `${title}: ${value} ${unit}`}
          >
            <div className='dashboard-ring__inner'>
              <strong>{value}</strong>
              <span>{unit}</span>
            </div>
          </div>
          {details?.length ? (
            <ul className='min-w-0 flex-1 space-y-2'>
              {details.map((item) => (
                <li key={item.label} className='flex items-center justify-between gap-2 text-xs'>
                  <span className='flex min-w-0 items-center gap-1.5 text-muted-foreground'>
                    <span className='size-2 shrink-0 rounded-full' style={{ backgroundColor: item.color }} />
                    <span className='truncate'>{item.label}</span>
                  </span>
                  <strong className='tabular-nums'>{item.value}</strong>
                </li>
              ))}
            </ul>
          ) : (
            <div className='min-w-0 flex-1'>
              <p className='text-sm font-semibold text-chart-2'>{showRing && percent === null ? 'Not available' : 'Current operational value'}</p>
              <p className='mt-1 text-xs text-muted-foreground'>Calculated from current pharmacy records</p>
            </div>
          )}
        </div>
        <div className='mt-2 flex items-center gap-2 rounded-md bg-muted/60 px-3 py-2 text-xs text-muted-foreground'>
          {tone === 'amber' ? <AlertTriangle className='size-4 text-destructive' /> : <CheckCircle2 className='size-4 text-chart-2' />}
          {footer}
        </div>
      </CardContent>
    </Card>
  )
}

function RevenueTrend({
  rows,
  periodDays,
  isLoading,
  hasError,
}: {
  rows: { day: string; revenue: number }[]
  periodDays: DashboardPeriod
  isLoading: boolean
  hasError: boolean
}) {
  return (
    <Card className='dashboard-panel-card h-full'>
      <CardHeader className='flex-row items-center justify-between space-y-0 pb-1'>
        <div>
          <CardTitle className='text-sm'>Sales Trend</CardTitle>
          <p className='mt-1 text-xs text-muted-foreground'>Completed POS revenue · last {periodDays} days</p>
        </div>
        <Badge variant='secondary'>{periodDays}D</Badge>
      </CardHeader>
      <CardContent>
        {isLoading ? (
          <div className='flex h-[150px] items-center justify-center gap-2 rounded-lg border border-dashed text-sm text-muted-foreground' role='status'>
            <RefreshCw className='size-4 animate-spin' />
            Loading sales trend…
          </div>
        ) : hasError ? (
          <div className='flex h-[150px] items-center justify-center rounded-lg border border-dashed text-center text-sm text-muted-foreground' role='status'>
            Sales trend is unavailable. Check the dashboard error above and try again.
          </div>
        ) : rows.length ? (
          <div className='h-[150px] w-full'>
            <ResponsiveContainer width='100%' height='100%'>
              <AreaChart data={fillRevenueDateGaps(rows)} margin={{ top: 12, right: 8, left: -18, bottom: 0 }}>
                <defs>
                  <linearGradient id='pharmacyRevenueFill' x1='0' y1='0' x2='0' y2='1'>
                    <stop offset='0%' stopColor='var(--chart-2)' stopOpacity={0.25} />
                    <stop offset='95%' stopColor='var(--chart-2)' stopOpacity={0.02} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray='3 3' vertical={false} stroke='var(--border)' />
                <XAxis
                  dataKey='day'
                  tickFormatter={formatDate}
                  tick={{ fontSize: 10, fill: 'var(--muted-foreground)' }}
                  tickLine={false}
                  axisLine={false}
                  minTickGap={24}
                />
                <YAxis
                  tick={{ fontSize: 10, fill: 'var(--muted-foreground)' }}
                  tickLine={false}
                  axisLine={false}
                  tickFormatter={(value: number) => formatNumber(value)}
                />
                <Tooltip
                  labelFormatter={(label) => formatDate(String(label))}
                  formatter={(value) => [formatNumber(Number(value), 2), 'Revenue']}
                  contentStyle={{ borderRadius: 10, borderColor: 'var(--border)', background: 'var(--card)', fontSize: 12 }}
                />
                <Area type='monotone' dataKey='revenue' stroke='var(--chart-2)' strokeWidth={2.5} fill='url(#pharmacyRevenueFill)' />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        ) : (
          <div className='flex h-[150px] items-center justify-center rounded-lg border border-dashed text-center text-sm text-muted-foreground'>
            No completed POS sales in this reporting window.
          </div>
        )}
      </CardContent>
    </Card>
  )
}

function formatRelativeTime(value: string) {
  const timestamp = new Date(value)
  if (Number.isNaN(timestamp.getTime())) return value

  const elapsedSeconds = Math.max(0, Math.floor((Date.now() - timestamp.getTime()) / 1000))
  if (elapsedSeconds < 60) return 'Just now'
  if (elapsedSeconds < 3600) return `${Math.floor(elapsedSeconds / 60)} min ago`
  if (elapsedSeconds < 86400) return `${Math.floor(elapsedSeconds / 3600)} hr ago`
  return formatDate(value)
}

function RecentActivity({
  rows,
  isLoading,
  hasError,
}: {
  rows: {
    id: string
    type: 'sale' | 'stock_updated' | 'patient_registered'
    title: string
    description: string | null
    occurred_at: string
    amount: number | null
  }[]
  isLoading: boolean
  hasError: boolean
}) {
  return (
    <Card className='dashboard-panel-card'>
      <CardHeader className='flex-row items-center gap-2 space-y-0 pb-2'>
        <Clock3 className='size-4 text-chart-3' />
        <CardTitle className='text-sm'>Recent Activity</CardTitle>
        {!isLoading && !hasError ? <Badge variant='outline' className='ml-auto'>{rows.length}</Badge> : null}
      </CardHeader>
      <CardContent>
        {rows.length ? (
          <ul className='space-y-1'>
            {rows.slice(0, 3).map((row) => {
              const Icon = row.type === 'sale'
                ? ShoppingCart
                : row.type === 'stock_updated'
                  ? Package
                  : UsersRound
              const tone = row.type === 'sale'
                ? 'bg-chart-2/15 text-chart-2'
                : row.type === 'stock_updated'
                  ? 'bg-chart-3/15 text-chart-3'
                  : 'bg-chart-4/15 text-chart-4'

              return (
                <li key={row.id} className='flex min-w-0 items-center gap-2 rounded-md px-1 py-1.5'>
                  <span className={`grid size-8 shrink-0 place-items-center rounded-full ${tone}`}>
                    <Icon className='size-4' aria-hidden='true' />
                  </span>
                  <div className='min-w-0 flex-1'>
                    <p className='truncate text-xs font-medium'>{row.title}</p>
                    {row.description ? (
                      <p className='truncate text-[11px] text-muted-foreground'>{row.description}</p>
                    ) : null}
                  </div>
                  {row.amount !== null ? (
                    <span className='shrink-0 text-xs font-semibold tabular-nums'>{formatNumber(row.amount, 2)}</span>
                  ) : null}
                  <time
                    className='shrink-0 text-[10px] text-muted-foreground'
                    dateTime={row.occurred_at}
                    title={new Date(row.occurred_at).toLocaleString()}
                  >
                    {formatRelativeTime(row.occurred_at)}
                  </time>
                </li>
              )
            })}
          </ul>
        ) : isLoading ? (
          <div className='flex min-h-[76px] items-center justify-center text-sm text-muted-foreground' role='status'>
            Loading recent activity…
          </div>
        ) : hasError ? (
          <div className='flex min-h-[76px] items-center justify-center text-center text-sm text-muted-foreground' role='status'>
            Recent activity is unavailable. Retry the dashboard request.
          </div>
        ) : (
          <div className='flex min-h-[76px] flex-col items-center justify-center rounded-lg border border-dashed bg-muted/20 px-4 py-4 text-center'>
            <Activity className='mb-2 size-5 text-muted-foreground' />
            <p className='text-sm font-medium'>No recent activity</p>
            <p className='mt-1 text-xs text-muted-foreground'>Completed sales, stock updates and new registrations will appear here.</p>
          </div>
        )}
      </CardContent>
    </Card>
  )
}

function MedicinesAttention({
  rows,
  isLoading,
  hasError,
}: {
  rows: {
    id: number
    name: string
    available_packs: number
    reorder_level: number
    days_on_hand: number | null
    stock_value: number
  }[]
  isLoading: boolean
  hasError: boolean
}) {
  return (
    <Card className='dashboard-panel-card h-full'>
      <CardHeader className='flex-row items-center justify-between space-y-0 pb-2'>
        <div className='flex items-center gap-2'>
          <AlertTriangle className='size-4 text-chart-5' />
          <CardTitle className='text-sm'>Medicines Needing Attention</CardTitle>
        </div>
        {!isLoading && !hasError ? <Badge variant='outline'>{rows.length} items</Badge> : null}
      </CardHeader>
      <CardContent>
        {rows.length ? (
          <div className='overflow-x-auto'>
            <table className='w-full min-w-[430px] text-left text-xs'>
              <thead>
                <tr className='border-b text-muted-foreground'>
                  <th className='px-2 py-2 font-medium'>Medicine</th>
                  <th className='px-2 py-2 text-right font-medium'>In stock</th>
                  <th className='px-2 py-2 text-right font-medium'>Reorder at</th>
                  <th className='px-2 py-2 text-right font-medium'>Days cover</th>
                  <th className='px-2 py-2 text-right font-medium'>Status</th>
                </tr>
              </thead>
              <tbody>
                {rows.slice(0, 4).map((item) => {
                  const critical = item.available_packs <= item.reorder_level
                  return (
                    <tr key={item.id} className='border-b last:border-0'>
                      <td className='max-w-[150px] truncate px-2 py-1.5 font-medium'>{item.name}</td>
                      <td className='px-2 py-2.5 text-right tabular-nums'>{formatNumber(item.available_packs, 1)}</td>
                      <td className='px-2 py-2.5 text-right tabular-nums'>{formatNumber(item.reorder_level, 1)}</td>
                      <td className='px-2 py-2.5 text-right tabular-nums'>{item.days_on_hand === null ? '—' : formatNumber(item.days_on_hand, 1)}</td>
                      <td className='px-2 py-2.5 text-right'>
                        <Badge variant={critical ? 'destructive' : 'secondary'}>{critical ? 'Low stock' : 'Watch'}</Badge>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        ) : isLoading ? (
          <div className='flex min-h-[120px] items-center justify-center text-sm text-muted-foreground' role='status'>
            Loading reorder attention…
          </div>
        ) : hasError ? (
          <div className='flex min-h-[120px] items-center justify-center text-center text-sm text-muted-foreground' role='status'>
            Reorder attention is unavailable. Retry the dashboard request.
          </div>
        ) : (
          <div className='flex min-h-[120px] flex-col items-center justify-center text-center'>
            <CheckCircle2 className='mb-2 size-7 text-chart-2' />
            <p className='text-sm font-medium'>No reorder alerts</p>
            <p className='mt-1 text-xs text-muted-foreground'>No medicines currently match the reorder attention rules.</p>
          </div>
        )}
      </CardContent>
    </Card>
  )
}

export function Dashboard() {
  const [periodDays, setPeriodDays] = useState<DashboardPeriod>(30)
  const [requestedPharmacyId, setRequestedPharmacyId] = useState<number | null>(null)
  const pharmacyContextQuery = useQuery({
    queryKey: ['dashboard-pharmacy-context'],
    queryFn: fetchDashboardContext,
    staleTime: 60_000,
    retry: (failureCount, error) => {
      if (error instanceof ApiError && error.status < 500 && error.status !== 408 && error.status !== 429) return false
      return failureCount < 1
    },
  })
  const pharmacies = pharmacyContextQuery.data?.pharmacies ?? []
  const selectedPharmacyId = requestedPharmacyId ?? (pharmacies.length === 1 ? pharmacies[0].id : null)
  const dashboardQuery = useQuery({
    queryKey: ['pharmacy-dashboard-summary', selectedPharmacyId, periodDays],
    queryFn: () => fetchDashboardSummary(selectedPharmacyId!, periodDays),
    enabled: selectedPharmacyId !== null,
    staleTime: 30_000,
    refetchInterval: 60_000,
    retry: (failureCount, error) => {
      if (
        error instanceof ApiError &&
        error.status < 500 &&
        error.status !== 408 &&
        error.status !== 429
      ) {
        return false
      }
      return failureCount < 1
    },
  })
  const summary = dashboardQuery.data
  const stockHealth = summary?.inventory.stock_health_pct ?? null
  const expiryRisk = summary?.inventory.expiry_health_pct === null || summary?.inventory.expiry_health_pct === undefined
    ? null
    : Math.max(0, 100 - summary.inventory.expiry_health_pct)

  return (
    <Main>
      <div className='pharmaviyum-dashboard'>
        <header className='dashboard-header dashboard-layout-full'>
          <div>
            <p className='text-xs font-medium text-muted-foreground'>Welcome back! Here's an overview of your pharmacy performance.</p>
            <h1 className='mt-1 text-3xl font-bold tracking-tight'>Dashboard</h1>
          </div>
          <div className='flex items-center gap-2'>
            <Select
              value={selectedPharmacyId === null ? '' : String(selectedPharmacyId)}
              onValueChange={(value) => setRequestedPharmacyId(Number(value))}
            >
              <SelectTrigger
                className='h-9 w-[190px] rounded-lg'
                aria-label='Select pharmacy'
                disabled={pharmacyContextQuery.isPending || pharmacies.length === 0}
              >
                <SelectValue placeholder='Select pharmacy' />
              </SelectTrigger>
              <SelectContent align='end'>
                {pharmacies.map((pharmacy) => (
                  <SelectItem key={pharmacy.id} value={String(pharmacy.id)}>{pharmacy.name}</SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Select value={String(periodDays)} onValueChange={(value) => setPeriodDays(Number(value) as DashboardPeriod)}>
              <SelectTrigger className='h-9 w-[142px] rounded-lg' aria-label='Reporting period'>
                <CalendarDays className='size-4' />
                <SelectValue placeholder='Period' />
              </SelectTrigger>
              <SelectContent align='end'>
                <SelectItem value='7'>Last 7 days</SelectItem>
                <SelectItem value='30'>Last 30 days</SelectItem>
                <SelectItem value='90'>Last 90 days</SelectItem>
                <SelectItem value='365'>Last 1 year</SelectItem>
              </SelectContent>
            </Select>
            <Button
              variant='outline'
              size='sm'
              onClick={() => void dashboardQuery.refetch()}
              disabled={dashboardQuery.isFetching || selectedPharmacyId === null}
              aria-label='Refresh dashboard data'
            >
              <RefreshCw className={`size-4 ${dashboardQuery.isFetching ? 'animate-spin' : ''}`} />
              <span className='sr-only sm:not-sr-only sm:ml-2'>Refresh</span>
            </Button>
          </div>
        </header>

        {pharmacyContextQuery.isPending ? (
          <Card className='dashboard-layout-full'>
            <CardContent className='flex min-h-48 items-center justify-center gap-2 text-sm text-muted-foreground' role='status'>
              <RefreshCw className='size-4 animate-spin' />
              Loading your pharmacy access…
            </CardContent>
          </Card>
        ) : null}

        {pharmacyContextQuery.isError ? (
          <div role='alert' className='dashboard-layout-full rounded-lg border border-destructive/30 bg-destructive/5 p-3 text-sm text-destructive'>
            Pharmacy access could not be loaded: {pharmacyContextQuery.error.message}
          </div>
        ) : null}

        {pharmacyContextQuery.isSuccess && pharmacies.length === 0 ? (
          <Card className='dashboard-layout-full'>
            <CardContent className='flex min-h-48 flex-col items-center justify-center gap-2 text-center'>
              <Package className='size-8 text-muted-foreground' />
              <p className='font-medium'>No active pharmacy access</p>
              <p className='max-w-md text-sm text-muted-foreground'>Your account is not currently associated with an active pharmacy. Contact an administrator to review your pharmacy membership.</p>
            </CardContent>
          </Card>
        ) : null}

        {pharmacyContextQuery.isSuccess && pharmacies.length > 1 && selectedPharmacyId === null ? (
          <Card className='dashboard-layout-full'>
            <CardContent className='flex min-h-48 flex-col items-center justify-center gap-2 text-center'>
              <Package className='size-8 text-muted-foreground' />
              <p className='font-medium'>Select a pharmacy</p>
              <p className='max-w-md text-sm text-muted-foreground'>Choose an authorized pharmacy above to load its operational metrics.</p>
            </CardContent>
          </Card>
        ) : null}

        {selectedPharmacyId !== null ? <>
        <section className='dashboard-layout-full dashboard-sales-grid' aria-label='Sales key performance indicators'>
          <MetricCard
            title={`Sales · Last ${periodDays} days`}
            value={formatNumber(summary?.sales.selected_period.revenue, 2)}
            caption={`${formatNumber(summary?.sales.selected_period.orders)} completed receipts`}
            icon={ShoppingCart}
            tone='green'
            change={summary?.sales.selected_period.growth_pct}
          />
          <MetricCard
            title='Completed receipts'
            value={formatNumber(summary?.sales.selected_period.orders)}
            caption={'Last ' + periodDays + ' days'}
            icon={ShoppingCart}
            tone='amber'
          />
          <MetricCard
            title='Patients with purchases'
            value={formatNumber(summary?.patients.with_purchases_in_period)}
            caption={`Unique patients with recorded purchases · ${periodDays} days`}
            icon={UsersRound}
            tone='blue'
          />
          <MetricCard
            title='Average receipt'
            value={formatNumber(summary?.sales.selected_period.average_order_value, 2)}
            caption='Revenue per completed receipt'
            icon={Activity}
            tone='violet'
          />
        </section>

        <section className='dashboard-layout-full dashboard-rings-grid' aria-label='Inventory health indicators'>
          <RingMetric
            title='Stock Health'
            value={stockHealth === null ? '—' : `${formatNumber(stockHealth, 0)}%`}
            unit='Healthy'
            percent={stockHealth}
            tone='green'
            segments={[
              { value: Math.max(0, (summary?.inventory.tracked_skus ?? 0) - (summary?.inventory.low_stock ?? 0)), color: 'var(--chart-2)' },
              { value: Math.max(0, (summary?.inventory.low_stock ?? 0) - (summary?.attention.stockout_items ?? 0)), color: 'var(--chart-5)' },
              { value: summary?.attention.stockout_items ?? 0, color: 'var(--destructive)' },
            ]}
            details={[
              { label: 'Healthy stock', value: formatNumber(Math.max(0, (summary?.inventory.tracked_skus ?? 0) - (summary?.inventory.low_stock ?? 0))), color: 'var(--chart-2)' },
              { label: 'Low stock', value: formatNumber(Math.max(0, (summary?.inventory.low_stock ?? 0) - (summary?.attention.stockout_items ?? 0))), color: 'var(--chart-5)' },
              { label: 'Out of stock', value: formatNumber(summary?.attention.stockout_items), color: 'var(--destructive)' },
            ]}
            footer={stockHealth === null ? 'Stock health is not available' : 'Stock health from tracked pharmacy SKUs'}
          />
          <RingMetric
            title='Median Stock Cover'
            value={summary?.inventory.days_on_hand === null || summary?.inventory.days_on_hand === undefined ? '—' : formatNumber(summary.inventory.days_on_hand, 0)}
            unit='Days'
            percent={null}
            showRing={false}
            tone='blue'
            footer='Median coverage based on recent POS pack demand'
          />
          <RingMetric
            title='Expiry-Risk Share'
            value={expiryRisk === null ? '—' : `${formatNumber(expiryRisk, 1)}%`}
            unit='At risk'
            percent={expiryRisk}
            tone='amber'
            segments={[
              { value: summary?.inventory.expiry_red ?? 0, color: 'var(--destructive)' },
              { value: summary?.inventory.expiry_yellow ?? 0, color: 'var(--chart-5)' },
              { value: summary?.inventory.expiry_green ?? 0, color: 'var(--chart-2)' },
              { value: summary?.inventory.missing_expiry ?? 0, color: 'var(--muted-foreground)' },
            ]}
            details={[
              { label: 'Expired / critical', value: formatNumber(summary?.inventory.expiry_red), color: 'var(--destructive)' },
              { label: 'Expiring ≤ 12 months', value: formatNumber(summary?.inventory.expiry_yellow), color: 'var(--chart-5)' },
              { label: 'Healthy expiry', value: formatNumber(summary?.inventory.expiry_green), color: 'var(--chart-2)' },
              { label: 'Missing expiry date', value: formatNumber(summary?.inventory.missing_expiry), color: 'var(--muted-foreground)' },
            ]}
            footer='Risk share is derived from tracked expiry records'
          />
        </section>

        <section className='dashboard-layout-full dashboard-pipeline-grid' aria-label='Pharmacy operational pipelines'>
          <Card className='dashboard-panel-card'>
            <CardHeader className='pb-2'><CardTitle className='text-sm'>Replenishment pipeline</CardTitle></CardHeader>
            <CardContent className='space-y-2'>
              <div className='dashboard-pipeline-track' role='img' aria-label={`Stock status: ${formatNumber(summary?.attention.stockout_items)} out of stock, ${formatNumber(summary?.inventory.low_stock)} low stock, ${formatNumber(summary?.inventory.tracked_skus)} tracked SKUs`}>
                <span className='bg-destructive' style={{ flex: summary?.attention.stockout_items ?? 0 }} />
                <span className='bg-chart-5' style={{ flex: Math.max(0, (summary?.inventory.low_stock ?? 0) - (summary?.attention.stockout_items ?? 0)) }} />
                <span className='bg-chart-2' style={{ flex: Math.max(0, (summary?.inventory.tracked_skus ?? 0) - (summary?.inventory.low_stock ?? 0)) }} />
              </div>
              <div className='flex flex-wrap justify-between gap-x-3 gap-y-1 text-[11px] text-muted-foreground'>
                <span><i className='dashboard-legend-dot bg-destructive' />Out of stock {formatNumber(summary?.attention.stockout_items)}</span>
                <span><i className='dashboard-legend-dot bg-chart-5' />Below reorder level {formatNumber(Math.max(0, (summary?.inventory.low_stock ?? 0) - (summary?.attention.stockout_items ?? 0)))}</span>
                <span><i className='dashboard-legend-dot bg-chart-2' />Healthy {formatNumber(Math.max(0, (summary?.inventory.tracked_skus ?? 0) - (summary?.inventory.low_stock ?? 0)))}</span>
              </div>
            </CardContent>
          </Card>
          <Card className='dashboard-panel-card'>
            <CardHeader className='pb-2'><CardTitle className='text-sm'>Expiry control pipeline</CardTitle></CardHeader>
            <CardContent className='space-y-2'>
              <div className='dashboard-pipeline-track' role='img' aria-label='Expiry status distribution'>
                <span className='bg-destructive' style={{ flex: summary?.inventory.expiry_red ?? 0 }} />
                <span className='bg-chart-5' style={{ flex: summary?.inventory.expiry_yellow ?? 0 }} />
                <span className='bg-chart-2' style={{ flex: summary?.inventory.expiry_green ?? 0 }} />
                <span className='bg-muted-foreground/40' style={{ flex: summary?.inventory.missing_expiry ?? 0 }} />
              </div>
              <div className='flex flex-wrap justify-between gap-x-3 gap-y-1 text-[11px] text-muted-foreground'>
                <span><i className='dashboard-legend-dot bg-destructive' />Expired / critical {formatNumber(summary?.inventory.expiry_red)}</span>
                <span><i className='dashboard-legend-dot bg-chart-5' />Warning {formatNumber(summary?.inventory.expiry_yellow)}</span>
                <span><i className='dashboard-legend-dot bg-chart-2' />Healthy {formatNumber(summary?.inventory.expiry_green)}</span>
                <span><i className='dashboard-legend-dot bg-muted-foreground/40' />Untracked {formatNumber(summary?.inventory.missing_expiry)}</span>
              </div>
            </CardContent>
          </Card>
        </section>

        {dashboardQuery.error ? (
          <div role='alert' className='dashboard-layout-full rounded-lg border border-destructive/30 bg-destructive/5 p-3 text-sm text-destructive'>
            Dashboard data could not be loaded: {dashboardQuery.error.message}
          </div>
        ) : null}

        <section className='dashboard-layout-full dashboard-bottom-grid' aria-label='Sales trend and pharmacy attention'>
          <RevenueTrend
            rows={summary?.sales.daily_revenue ?? []}
            periodDays={periodDays}
            isLoading={dashboardQuery.isPending}
            hasError={dashboardQuery.isError}
          />
          <div className='dashboard-side-stack'>
            <MedicinesAttention
              rows={summary?.reorder_attention ?? []}
              isLoading={dashboardQuery.isPending}
              hasError={dashboardQuery.isError}
            />
            <RecentActivity
              rows={summary?.recent_activity ?? []}
              isLoading={dashboardQuery.isPending}
              hasError={dashboardQuery.isError}
            />
          </div>
        </section>

        <footer className='dashboard-layout-full flex flex-wrap items-center justify-between gap-2 border-t pt-3 text-xs text-muted-foreground'>
          <span>Pharmaviyum · Pharmacy operations dashboard</span>
          <span>
            {summary
              ? `Updated ${new Date(summary.as_of).toLocaleString()} · ${summary.timezone}`
              : dashboardQuery.isPending
                ? 'Loading live pharmacy data…'
                : 'Dashboard data unavailable'}
          </span>
        </footer>
        </> : null}
      </div>
    </Main>
  )
}
