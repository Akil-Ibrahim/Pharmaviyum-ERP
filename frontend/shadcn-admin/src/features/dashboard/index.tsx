import { useQuery } from '@tanstack/react-query'
import { Link } from '@tanstack/react-router'
import {
  ArrowRight,
  CalendarClock,
  PackageSearch,
  RefreshCw,
  ShoppingCart,
} from 'lucide-react'
import {
  Area,
  AreaChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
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
} from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import { Main } from '@/components/layout/main'
import { apiFetch } from '@/lib/api-client'
import './dashboard.css'

type DashboardSummary = {
  as_of: string
  timezone: string
  sales: {
    today: number
    revenue_30d: number
    previous_revenue_30d: number
    revenue_growth_30d: number | null
    average_order_value_30d: number
    orders_30d: number
    daily_revenue: { day: string; revenue: number }[]
    by_category: { category: string; lines: number; packs: number; revenue: number }[]
  }
  inventory: {
    retail_value: number
    items: number
    tracked_skus: number
    low_stock: number
    stock_health_pct: number | null
    expiry_health_pct: number | null
    days_on_hand: number | null
    expiry_tracked: number
    missing_expiry: number
    expiry_red: number
    expiry_yellow: number
    expiry_green: number
    expired: number
    critical_expiry: number
    warning_expiry: number
  }
  attention: {
    stockout_items: number
    near_expiry_value: number
    slow_moving_items: number
    slow_moving_stock_value: number
  }
  top_products: {
    id: number
    name: string
    packs: number
    revenue: number
    stock: number
  }[]
  reorder_attention: {
    id: number
    name: string
    available_packs: number
    reorder_level: number
    packs_30d: number
    days_on_hand: number | null
    stock_value: number
  }[]
}

const number = (value: number) =>
  new Intl.NumberFormat('en-US', { maximumFractionDigits: 0 }).format(value)
const decimal = (value: number) =>
  new Intl.NumberFormat('en-US', { maximumFractionDigits: 1 }).format(value)
const amount = (value: number) =>
  new Intl.NumberFormat('en-US', { maximumFractionDigits: 0 }).format(value)

const dateTime = (value: string, timeZone: string) =>
  new Intl.DateTimeFormat('en-US', {
    dateStyle: 'medium',
    timeStyle: 'short',
    timeZone,
  }).format(new Date(value))

const formatBusinessDay = (value: string) => {
  const [year, month, day] = value.slice(0, 10).split('-').map(Number)
  return new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: 'numeric',
    timeZone: 'UTC',
  }).format(new Date(Date.UTC(year, month - 1, day, 12)))
}

function completeDailyRevenue(
  points: { day: string; revenue: number }[],
  asOf: string,
  timeZone: string
) {
  const revenueByDay = new Map(
    points.map((point) => [point.day.slice(0, 10), point.revenue])
  )
  const dateParts = new Intl.DateTimeFormat('en-US', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(new Date(asOf))
  const parts = Object.fromEntries(
    dateParts.map((part) => [part.type, part.value])
  )
  const endUtc = Date.UTC(
    Number(parts.year),
    Number(parts.month) - 1,
    Number(parts.day)
  )

  return Array.from({ length: 30 }, (_, index) => {
    const date = new Date(endUtc - (29 - index) * 24 * 60 * 60 * 1000)
    const day = date.toISOString().slice(0, 10)
    return { day, revenue: revenueByDay.get(day) ?? 0 }
  })
}

function CircularMetric({
  label,
  value,
  detail,
  tone = 'primary',
}: {
  label: string
  value: number | null | undefined
  detail: string
  tone?: 'primary' | 'success' | 'warning' | 'danger'
}) {
  const safeValue =
    value == null || !Number.isFinite(value)
      ? null
      : Math.max(0, Math.min(100, value))
  const colors = {
    primary: 'var(--primary)',
    success: 'var(--success)',
    warning: 'var(--warning)',
    danger: 'var(--destructive)',
  }
  return (
    <div className='dashboard-ring-metric'>
      <div
        className='dashboard-ring'
        style={{
          background:
            safeValue == null
              ? 'var(--muted)'
              : `conic-gradient(${colors[tone]} ${safeValue}%, var(--muted) 0)`,
        }}
        role='img'
        aria-label={safeValue == null ? `${label}: unavailable` : `${label}: ${Math.round(safeValue)} percent`}
      >
        <span>{safeValue == null ? '—' : `${Math.round(safeValue)}%`}</span>
      </div>
      <div className='min-w-0'>
        <p className='text-sm font-semibold'>{label}</p>
        <p className='mt-1 text-xs text-muted-foreground'>{detail}</p>
      </div>
    </div>
  )
}


function EmptyState({ children }: { children: string }) {
  return (
    <div className='flex min-h-24 items-center justify-center rounded-lg border border-dashed px-4 text-center text-sm text-muted-foreground'>
      {children}
    </div>
  )
}

function ExpiryPipeline({
  data,
  isPending,
}: {
  data: DashboardSummary['inventory'] | undefined
  isPending: boolean
}) {
  const buckets = [
    { label: 'Missing date', value: data?.missing_expiry ?? 0, color: 'var(--muted-foreground)' },
    { label: 'Expired', value: data?.expired ?? 0, color: 'var(--destructive)' },
    { label: '≤ 90 days', value: data?.critical_expiry ?? 0, color: 'var(--warning)' },
    { label: '91–365 days', value: data?.warning_expiry ?? 0, color: 'var(--info)' },
    { label: '> 365 days', value: data?.expiry_green ?? 0, color: 'var(--success)' },
  ]
  // Missing-expiry lots are counted separately from expiry_tracked by the API.
  const total = buckets.reduce((sum, bucket) => sum + bucket.value, 0)

  return (
    <div className='space-y-3'>
      <div className='flex flex-wrap items-center justify-between gap-2'>
        <div>
          <h3 className='text-sm font-semibold'>Expiry exposure</h3>
          <p className='text-xs text-muted-foreground'>Tracked inventory lots by expiry window</p>
        </div>
        <Badge variant='outline'>{isPending ? '—' : number((data?.expiry_tracked ?? 0) + (data?.missing_expiry ?? 0))} lots assessed</Badge>
      </div>
      {isPending ? (
        <Skeleton className='h-3 w-full' />
      ) : total > 0 ? (
        <div
          className='dashboard-expiry-pipeline'
          role='img'
          aria-label={buckets.map((bucket) => `${bucket.label}: ${bucket.value}`).join(', ')}
        >
          {buckets.map((bucket) => (
            <span
              key={bucket.label}
              style={{
                width: `${(bucket.value / total) * 100}%`,
                background: bucket.color,
              }}
            />
          ))}
        </div>
      ) : (
        <div className='h-3 rounded-full bg-muted' />
      )}
      <div className='grid grid-cols-2 gap-x-4 gap-y-3 sm:grid-cols-5'>
        {buckets.map((bucket) => (
          <div key={bucket.label} className='min-w-0'>
            <p className='text-xs text-muted-foreground'>{bucket.label}</p>
            <p className='mt-1 text-lg font-semibold tabular-nums'>
              {isPending ? '—' : number(bucket.value)}
            </p>
          </div>
        ))}
      </div>
    </div>
  )
}

export function Dashboard() {
  const { data, error, isError, isPending, isFetching, refetch } = useQuery({
    queryKey: ['dashboard', 'summary'],
    queryFn: () => apiFetch<DashboardSummary>('/api/v1/dashboard/summary'),
    staleTime: 60_000,
    retry: 1,
  })

  const revenueTrend = data
    ? completeDailyRevenue(data.sales.daily_revenue, data.as_of, data.timezone)
    : []
  const revenueGrowth = data?.sales.revenue_growth_30d
  const revenueGrowthLabel =
    revenueGrowth == null
      ? 'Comparison unavailable — no prior-period sales'
      : `${revenueGrowth > 0 ? '▲ ' : revenueGrowth < 0 ? '▼ ' : '— '}${revenueGrowth > 0 ? '+' : ''}${revenueGrowth}% vs previous 30 days`

  const expiryTotal =
    (data?.inventory.expired ?? 0) +
    (data?.inventory.critical_expiry ?? 0) +
    (data?.inventory.warning_expiry ?? 0)
  const trackedLots = data?.inventory.expiry_tracked ?? 0

  return (
    <Main>
      <div className='pharmaviyum-dashboard pharmacy-dashboard-page space-y-5'>
        <section className='flex flex-wrap items-center justify-between gap-3 border-b pb-4'>
          <div className='min-w-0'>
            <p className='text-xs font-semibold uppercase tracking-[0.14em] text-muted-foreground'>Pharmaviyum ERP · Operations</p>
            <h1 className='mt-1 text-2xl font-semibold tracking-tight sm:text-3xl'>Pharmacy overview</h1>
            <p className='mt-1 text-sm text-muted-foreground'>Sales, inventory health, expiry risk and replenishment in one operational view</p>
            {data?.as_of && <p className='mt-1 text-xs text-muted-foreground'>Updated {dateTime(data.as_of, data.timezone)}</p>}
          </div>
          <div className='flex shrink-0 gap-2'>
            <Button variant='outline' size='sm' onClick={() => void refetch()} disabled={isFetching}>
              <RefreshCw className={`mr-2 size-4 ${isFetching ? 'animate-spin' : ''}`} /> Refresh
            </Button>
            <Button size='sm' asChild><Link to='/pos'><ShoppingCart className='mr-2 size-4' /> Open POS</Link></Button>
          </div>
        </section>

        {isError && (
          <div role='alert' className='flex flex-wrap items-center justify-between gap-3 rounded-lg border border-destructive/30 bg-destructive/5 p-4 text-sm'>
            <span>{error instanceof Error ? error.message : 'Unable to load dashboard metrics.'}</span>
            <Button variant='outline' size='sm' onClick={() => void refetch()}>Retry</Button>
          </div>
        )}

        <Card className='dashboard-unified-card'>
          <CardContent className='space-y-6 p-4 sm:p-6'>
            <section aria-labelledby='sales-performance-title' className='space-y-4'>
              <div className='flex flex-wrap items-start justify-between gap-2'>
                <div>
                  <h2 id='sales-performance-title' className='text-base font-semibold'>Sales performance</h2>
                  <p className='text-xs text-muted-foreground'>Completed POS receipts · current business day and trailing 30 days</p>
                </div>
                <Badge variant='secondary'>Live operations</Badge>
              </div>

              <div className='grid grid-cols-2 gap-4 xl:grid-cols-4'>
                <div className='dashboard-primary-kpi'>
                  <p className='text-xs text-muted-foreground'>Sales today</p>
                  <p className='mt-1 text-2xl font-semibold tabular-nums'>{isPending ? '—' : amount(data?.sales.today ?? 0)}</p>
                  <p className='text-xs text-muted-foreground'>Realized sales today</p>
                </div>
                <div className='dashboard-primary-kpi'>
                  <p className='text-xs text-muted-foreground'>Revenue · 30 days</p>
                  <p className='mt-1 text-2xl font-semibold tabular-nums'>{isPending ? '—' : amount(data?.sales.revenue_30d ?? 0)}</p>
                  <p className='text-xs text-muted-foreground'>{revenueGrowthLabel}</p>
                </div>
                <div className='dashboard-primary-kpi'>
                  <p className='text-xs text-muted-foreground'>Average order value</p>
                  <p className='mt-1 text-2xl font-semibold tabular-nums'>{isPending ? '—' : amount(data?.sales.average_order_value_30d ?? 0)}</p>
                  <p className='text-xs text-muted-foreground'>30-day completed receipts</p>
                </div>
                <div className='dashboard-primary-kpi'>
                  <p className='text-xs text-muted-foreground'>Orders · 30 days</p>
                  <p className='mt-1 text-2xl font-semibold tabular-nums'>{isPending ? '—' : number(data?.sales.orders_30d ?? 0)}</p>
                  <p className='text-xs text-muted-foreground'>Completed POS receipts</p>
                </div>
              </div>

              <div className='grid gap-5 border-y py-4 sm:grid-cols-2 xl:grid-cols-4'>
                <CircularMetric
                  label='Stock health'
                  value={data?.inventory.stock_health_pct}
                  detail={`${number(data?.inventory.tracked_skus ?? 0)} tracked SKUs`}
                  tone='success'
                />
                <CircularMetric
                  label='Expiry health'
                  value={data?.inventory.expiry_health_pct}
                  detail={`${number(data?.inventory.expiry_tracked ?? 0)} tracked lots · excludes missing dates`}
                  tone='warning'
                />
                <div className='dashboard-inline-kpi'>
                  <p className='text-2xl font-semibold tabular-nums'>{isPending ? '—' : number(data?.inventory.low_stock ?? 0)}</p>
                  <p className='text-sm font-semibold'>Low stock</p>
                  <p className='text-xs text-muted-foreground'>At or below reorder level</p>
                </div>
                <div className='dashboard-inline-kpi'>
                  <p className='text-2xl font-semibold tabular-nums'>{isPending ? '—' : number(data?.attention.stockout_items ?? 0)}</p>
                  <p className='text-sm font-semibold'>Out of stock</p>
                  <p className='text-xs text-muted-foreground'>No available units</p>
                </div>
              </div>

              <div className='space-y-3'>
                <div className='flex flex-wrap items-center justify-between gap-2'>
                  <div>
                    <h3 className='text-sm font-semibold'>Revenue trend</h3>
                    <p className='text-xs text-muted-foreground'>Daily realized revenue · last 30 days</p>
                  </div>
                  <div className='text-right text-xs text-muted-foreground'>
                    <p>Previous period</p>
                    <p className='font-medium tabular-nums text-foreground'>{amount(data?.sales.previous_revenue_30d ?? 0)}</p>
                  </div>
                </div>
                {isPending ? <Skeleton className='h-48 w-full' /> : data?.sales.orders_30d === 0 ? (
                  <EmptyState>No realized sales were recorded in the last 30 days.</EmptyState>
                ) : (
                  <div className='h-48 w-full' role='img' aria-label='Daily realized revenue for the last 30 days'>
                    <ResponsiveContainer width='100%' height='100%'>
                      <AreaChart data={revenueTrend} margin={{ top: 8, right: 12, bottom: 4, left: 0 }}>
                        <CartesianGrid strokeDasharray='3 3' vertical={false} className='stroke-border' />
                        <XAxis dataKey='day' tickLine={false} axisLine={false} fontSize={11} minTickGap={24} tickFormatter={formatBusinessDay} />
                        <YAxis tickLine={false} axisLine={false} width={64} fontSize={11} tickFormatter={amount} />
                        <Tooltip labelFormatter={(value) => formatBusinessDay(String(value))} formatter={(value) => amount(Number(value))} />
                        <defs>
                          <linearGradient id='revenueFill' x1='0' y1='0' x2='0' y2='1'>
                            <stop offset='0%' stopColor='var(--chart-2)' stopOpacity={0.28} />
                            <stop offset='95%' stopColor='var(--chart-2)' stopOpacity={0.015} />
                          </linearGradient>
                        </defs>
                        <Area type='monotone' dataKey='revenue' stroke='var(--chart-2)' strokeWidth={2.5} fill='url(#revenueFill)' dot={false} activeDot={{ r: 4, strokeWidth: 0 }} />
                      </AreaChart>
                    </ResponsiveContainer>
                  </div>
                )}
              </div>

              <div className='grid gap-4 border-t pt-4 lg:grid-cols-[minmax(0,1fr)_minmax(220px,0.85fr)]'>
                <div className='min-w-0'>
                  <div className='mb-2'>
                    <h3 className='text-sm font-semibold'>Legacy dispensing value</h3>
                    <p className='text-xs text-muted-foreground'>Patient purchase records · separate from POS receipts</p>
                  </div>
                  {isPending ? <Skeleton className='h-44 w-full' /> : !data?.sales.by_category.length ? (
                    <EmptyState>No legacy patient purchase values are available for this classification.</EmptyState>
                  ) : (
                    <div className='flex flex-wrap items-center gap-4'>
                      <div className='h-44 w-44 shrink-0' role='img' aria-label='Legacy recorded value by Rx/OTC classification'>
                        <ResponsiveContainer width='100%' height='100%'>
                          <PieChart>
                            <Pie data={data.sales.by_category} dataKey='revenue' nameKey='category' innerRadius='62%' outerRadius='88%' paddingAngle={2} stroke='var(--card)' strokeWidth={2}>
                              {data.sales.by_category.map((entry, index) => (
                                <Cell key={entry.category} fill={`var(--chart-${(index % 5) + 1})`} />
                              ))}
                            </Pie>
                            <Tooltip formatter={(value) => [amount(Number(value)), 'Recorded value']} />
                          </PieChart>
                        </ResponsiveContainer>
                      </div>
                      <div className='min-w-0 flex-1 space-y-2'>
                        {data.sales.by_category.slice(0, 6).map((entry, index) => (
                          <div key={entry.category} className='flex items-center justify-between gap-3 text-xs'>
                            <span className='flex min-w-0 items-center gap-2'>
                              <span className='size-2.5 shrink-0 rounded-sm' style={{ background: `var(--chart-${(index % 5) + 1})` }} />
                              <span className='truncate'>{entry.category}</span>
                            </span>
                            <span className='shrink-0 font-medium tabular-nums'>{amount(entry.revenue)}</span>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
                <div className='flex min-w-0 flex-col justify-center border-t pt-4 lg:border-l lg:border-t-0 lg:pl-5 lg:pt-0'>
                  <p className='text-xs font-medium uppercase tracking-wide text-muted-foreground'>Period comparison</p>
                  <p className='mt-1 text-2xl font-semibold tabular-nums'>{isPending ? '—' : amount(data?.sales.previous_revenue_30d ?? 0)}</p>
                  <p className='text-xs text-muted-foreground'>Previous 30-day realized revenue</p>
                  <div className='mt-4 flex items-center gap-2'>
                    <Badge variant={revenueGrowth == null ? 'outline' : revenueGrowth >= 0 ? 'secondary' : 'destructive'}>{revenueGrowth == null ? 'Unavailable' : `${revenueGrowth > 0 ? '+' : ''}${revenueGrowth}%`}</Badge>
                    <span className='text-xs text-muted-foreground'>vs previous period</span>
                  </div>
                </div>
              </div>
            </section>

            <div className='dashboard-section-divider' />

            <section aria-labelledby='inventory-control-title' className='space-y-4'>
              <div className='flex flex-wrap items-start justify-between gap-2'>
                <div>
                  <h2 id='inventory-control-title' className='text-base font-semibold'>Inventory & expiry control</h2>
                  <p className='text-xs text-muted-foreground'>Availability, stock cover and date-sensitive inventory</p>
                </div>
                <Button variant='outline' size='sm' asChild><Link to='/inventory'>Manage inventory <ArrowRight className='ml-2 size-4' /></Link></Button>
              </div>

              <div className='grid grid-cols-2 gap-x-5 gap-y-4 sm:grid-cols-4'>
                <div>
                  <p className='text-xs text-muted-foreground'>Sellable retail value</p>
                  <p className='mt-1 text-xl font-semibold tabular-nums'>{isPending ? '—' : amount(data?.inventory.retail_value ?? 0)}</p>
                  <p className='text-xs text-muted-foreground'>Retail price, not acquisition cost</p>
                </div>
                <div>
                  <p className='text-xs text-muted-foreground'>Median stock cover</p>
                  <p className='mt-1 text-xl font-semibold tabular-nums'>{isPending || data?.inventory.days_on_hand == null ? '—' : `${number(data.inventory.days_on_hand)} days`}</p>
                  <p className='text-xs text-muted-foreground'>Unexpired stock / POS demand</p>
                </div>
                <div>
                  <p className='text-xs text-muted-foreground'>Near-expiry stock value</p>
                  <p className='mt-1 text-xl font-semibold tabular-nums'>{isPending ? '—' : amount(data?.attention.near_expiry_value ?? 0)}</p>
                  <p className='text-xs text-muted-foreground'>At current retail price</p>
                </div>
                <div>
                  <p className='text-xs text-muted-foreground'>Slow-moving stock value</p>
                  <p className='mt-1 text-xl font-semibold tabular-nums'>{isPending ? '—' : amount(data?.attention.slow_moving_stock_value ?? 0)}</p>
                  <p className='text-xs text-muted-foreground'>{number(data?.attention.slow_moving_items ?? 0)} slow-moving SKUs</p>
                </div>
              </div>

              <ExpiryPipeline data={data?.inventory} isPending={isPending} />

              <div className='flex flex-wrap gap-x-6 gap-y-2 border-t pt-3 text-xs text-muted-foreground'>
                <span>Tracked SKUs <strong className='text-foreground'>{isPending ? '—' : number(data?.inventory.tracked_skus ?? 0)}</strong></span>
                <span>Tracked lots <strong className='text-foreground'>{isPending ? '—' : number(trackedLots)}</strong></span>
                <span>Slow-moving SKUs <strong className='text-foreground'>{isPending ? '—' : number(data?.attention.slow_moving_items ?? 0)}</strong></span>
                <span>At-risk expiry lots <strong className='text-foreground'>{isPending ? '—' : number(expiryTotal)}</strong></span>
              </div>
            </section>

            <div className='dashboard-section-divider' />

            <section aria-labelledby='product-performance-title' className='space-y-4'>
              <div>
                <h2 id='product-performance-title' className='text-base font-semibold'>Product performance & replenishment</h2>
                <p className='text-xs text-muted-foreground'>Fast-moving medicines and stock that needs purchasing attention</p>
              </div>
              <div className='grid gap-6 xl:grid-cols-2'>
                <section className='min-w-0' aria-label='Top selling medicines'>
                  <div className='mb-3 flex items-center justify-between gap-3'>
                    <div>
                      <h3 className='text-sm font-semibold'>Top selling medicines</h3>
                      <p className='text-xs text-muted-foreground'>Ranked by completed POS packs this month</p>
                    </div>
                    <PackageSearch className='size-5 text-muted-foreground' aria-hidden='true' />
                  </div>
                  {isPending ? (
                    <div className='space-y-3'><Skeleton className='h-9 w-full' /><Skeleton className='h-9 w-full' /><Skeleton className='h-9 w-full' /></div>
                  ) : !data?.top_products.length ? <EmptyState>No product sales have been recorded yet.</EmptyState> : (
                    <Table>
                      <TableHeader><TableRow><TableHead>Medicine</TableHead><TableHead className='text-right'>Packs</TableHead><TableHead className='text-right'>Stock units</TableHead></TableRow></TableHeader>
                      <TableBody>
                        {data.top_products.slice(0, 5).map((product) => (
                          <TableRow key={product.id}>
                            <TableCell className='max-w-48 truncate font-medium'>{product.name}</TableCell>
                            <TableCell className='text-right tabular-nums'>{decimal(product.packs)}</TableCell>
                            <TableCell className='text-right tabular-nums'>{number(product.stock)}</TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  )}
                </section>

                <section className='min-w-0 border-t pt-5 xl:border-l xl:border-t-0 xl:pl-6 xl:pt-0' aria-label='Reorder attention'>
                  <div className='mb-3 flex items-center justify-between gap-3'>
                    <div>
                      <h3 className='text-sm font-semibold'>Reorder attention</h3>
                      <p className='text-xs text-muted-foreground'>At or below configured reorder levels</p>
                    </div>
                    <CalendarClock className='size-5 text-muted-foreground' aria-hidden='true' />
                  </div>
                  {isPending ? (
                    <div className='space-y-3'><Skeleton className='h-9 w-full' /><Skeleton className='h-9 w-full' /><Skeleton className='h-9 w-full' /></div>
                  ) : !data?.reorder_attention.length ? <EmptyState>No products currently require reorder attention.</EmptyState> : (
                    <div className='space-y-3'>
                      {data.reorder_attention.slice(0, 6).map((product) => (
                        <div key={product.id} className='flex items-center justify-between gap-3 border-b pb-3 last:border-0 last:pb-0'>
                          <div className='min-w-0'>
                            <p className='truncate text-sm font-medium'>{product.name}</p>
                            <p className='mt-1 text-xs text-muted-foreground'>Reorder at {decimal(product.reorder_level)} · 30-day demand {decimal(product.packs_30d)}</p>
                          </div>
                          <Badge variant='secondary' className='shrink-0'>{decimal(product.available_packs)} left</Badge>
                        </div>
                      ))}
                    </div>
                  )}
                </section>
              </div>
            </section>
          </CardContent>
        </Card>

        <footer className='flex flex-wrap items-center justify-between gap-3 border-t pt-3 text-xs text-muted-foreground'>
          <span>Sales and demand use completed POS receipts. Legacy Rx/OTC values come from patient purchase records and are not POS revenue. Patient-level records are not displayed; gross margin requires acquisition cost.</span>
          <span>{data?.as_of ? `Data timestamp: ${dateTime(data.as_of, data.timezone)}` : 'Live API data'}</span>
        </footer>
      </div>
    </Main>
  )
}
