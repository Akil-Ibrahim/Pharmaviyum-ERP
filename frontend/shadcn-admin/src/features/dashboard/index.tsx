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
  CartesianGrid,
  Line,
  LineChart,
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
  CardDescription,
  CardHeader,
  CardTitle,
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
import { ConfigDrawer } from '@/components/config-drawer'
import { Header } from '@/components/layout/header'
import { Main } from '@/components/layout/main'
import { ProfileDropdown } from '@/components/profile-dropdown'
import { Search } from '@/components/search'
import { ThemeSwitch } from '@/components/theme-switch'
import { apiFetch } from '@/lib/api-client'
import './dashboard.css'

type DashboardSummary = {
  as_of: string
  timezone: string
  patients: { active: number }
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
  revenue: { month: number }
  orders: { month: number; completed_month: number }
  prescriptions: { month: number }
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
}: {
  label: string
  value: number | null | undefined
  detail: string
}) {
  const safeValue =
    value == null || !Number.isFinite(value)
      ? null
      : Math.max(0, Math.min(100, value))
  return (
    <div className='flex min-w-0 items-center gap-3'>
      <div
        className='dashboard-circular-metric'
        style={{
          background:
            safeValue == null
              ? 'var(--muted)'
              : `conic-gradient(var(--primary) ${safeValue}%, var(--muted) 0)`,
        }}
        role='img'
        aria-label={safeValue == null ? `${label}: unavailable` : `${label}: ${safeValue}%`}
      >
        <div className='dashboard-circular-metric__inner'>
          <span>{safeValue == null ? '—' : `${Math.round(safeValue)}%`}</span>
        </div>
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
    <div className='flex min-h-32 items-center justify-center rounded-lg border border-dashed px-4 text-center text-sm text-muted-foreground'>
      {children}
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
      : `${revenueGrowth > 0 ? '▲ ' : revenueGrowth < 0 ? '▼ ' : '— '}${revenueGrowth > 0 ? '+' : ''}${revenueGrowth}% vs previous 30 days · ${amount(data?.sales.previous_revenue_30d ?? 0)} prior revenue`
  const expiryRows = [
    { label: 'Missing expiry date', value: data?.inventory.missing_expiry ?? 0, variant: 'destructive' as const },
    { label: 'Expired', value: data?.inventory.expired ?? 0, variant: 'destructive' as const },
    { label: 'Expiring within 90 days', value: data?.inventory.critical_expiry ?? 0, variant: 'destructive' as const },
    { label: 'Expiring in 91–365 days', value: data?.inventory.warning_expiry ?? 0, variant: 'secondary' as const },
    { label: 'More than 365 days remaining', value: data?.inventory.expiry_green ?? 0, variant: 'outline' as const },
  ]

  return (
    <>
      <Header>
        <Search />
        <ThemeSwitch />
        <ConfigDrawer />
        <ProfileDropdown />
      </Header>
      <Main>
        <div className='pharmaviyum-dashboard pharmacy-dashboard-page space-y-5'>
          <section className='flex flex-wrap items-center justify-between gap-3 border-b pb-4'>
            <div className='min-w-0'>
              <p className='text-xs font-semibold uppercase tracking-[0.14em] text-muted-foreground'>Pharmaviyum ERP · Operations</p>
              <h1 className='mt-1 text-2xl font-semibold tracking-tight sm:text-3xl'>Pharmacy overview</h1>
              <p className='mt-1 text-sm text-muted-foreground'>Sales performance, stock availability and expiry control</p>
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

          <Card className='dashboard-section-card'>
            <CardHeader className='flex flex-row flex-wrap items-start justify-between gap-3'>
              <div>
                <CardTitle>Sales performance</CardTitle>
                <CardDescription>Completed POS receipts · current business day and trailing 30 days</CardDescription>
              </div>
              <Badge variant='secondary'>Live operations</Badge>
            </CardHeader>
            <CardContent className='space-y-5'>
              <div className='grid gap-3 sm:grid-cols-3'>
                <div className='dashboard-metric-tile'>
                  <p className='text-xs text-muted-foreground'>Sales today</p>
                  <p className='mt-2 text-2xl font-semibold tabular-nums'>{isPending ? '—' : amount(data?.sales.today ?? 0)}</p>
                  <p className='mt-1 text-xs text-muted-foreground'>Realized sales today</p>
                </div>
                <div className='dashboard-metric-tile'>
                  <p className='text-xs text-muted-foreground'>Revenue · 30 days</p>
                  <p className='mt-2 text-2xl font-semibold tabular-nums'>{isPending ? '—' : amount(data?.sales.revenue_30d ?? 0)}</p>
                  <p className='mt-1 text-xs text-muted-foreground'>{revenueGrowthLabel}</p>
                </div>
                <div className='dashboard-metric-tile'>
                  <p className='text-xs text-muted-foreground'>Average order value</p>
                  <p className='mt-2 text-2xl font-semibold tabular-nums'>{isPending ? '—' : amount(data?.sales.average_order_value_30d ?? 0)}</p>
                  <p className='mt-1 text-xs text-muted-foreground'>{number(data?.sales.orders_30d ?? 0)} completed receipts in 30 days</p>
                </div>
              </div>
              <div className='grid gap-4 border-t py-4 sm:grid-cols-2'>
                <CircularMetric
                  label='Stock health'
                  value={data?.inventory.stock_health_pct}
                  detail={`${number(data?.inventory.tracked_skus ?? 0)} tracked SKUs · ${number(data?.inventory.low_stock ?? 0)} at or below reorder level`}
                />
                <CircularMetric
                  label='Expiry health'
                  value={data?.inventory.expiry_health_pct}
                  detail={`${number(data?.inventory.expiry_tracked ?? 0)} tracked lots · excludes missing expiry dates`}
                />
              </div>
              <div className='border-t pt-4'>
                <div className='mb-3 flex flex-wrap items-center justify-between gap-2'>
                  <div>
                    <h3 className='text-sm font-semibold'>Revenue trend</h3>
                    <p className='text-xs text-muted-foreground'>Daily realized revenue · last 30 days</p>
                  </div>
                  <span className='text-xs text-muted-foreground'>Previous period: {amount(data?.sales.previous_revenue_30d ?? 0)}</span>
                </div>
                {isPending ? <Skeleton className='h-56 w-full' /> : data?.sales.orders_30d === 0 ? (
                  <EmptyState>No realized sales were recorded in the last 30 days.</EmptyState>
                ) : (
                  <div className='h-56 w-full' role='img' aria-label='Daily realized revenue for the last 30 days'>
                    <ResponsiveContainer width='100%' height='100%'>
                      <LineChart data={revenueTrend} margin={{ top: 8, right: 12, bottom: 4, left: 0 }}>
                        <CartesianGrid strokeDasharray='3 3' vertical={false} className='stroke-border' />
                        <XAxis dataKey='day' tickLine={false} axisLine={false} fontSize={11} minTickGap={24} tickFormatter={formatBusinessDay} />
                        <YAxis tickLine={false} axisLine={false} width={64} fontSize={11} tickFormatter={amount} />
                        <Tooltip labelFormatter={(value) => formatBusinessDay(String(value))} formatter={(value) => amount(Number(value))} />
                        <Line type='monotone' dataKey='revenue' stroke='var(--primary)' strokeWidth={2.5} dot={false} activeDot={{ r: 4 }} />
                      </LineChart>
                    </ResponsiveContainer>
                  </div>
                )}
              </div>
            </CardContent>
          </Card>

          <Card className='dashboard-section-card'>
            <CardHeader>
              <CardTitle>Inventory & expiry control</CardTitle>
              <CardDescription>Availability, stock cover and date-sensitive inventory</CardDescription>
            </CardHeader>
            <CardContent className='space-y-5'>
              <div className='grid gap-3 sm:grid-cols-2 xl:grid-cols-4'>
                <div className='dashboard-metric-tile'>
                  <p className='text-xs text-muted-foreground'>Sellable retail value</p>
                  <p className='mt-2 text-xl font-semibold tabular-nums'>{isPending ? '—' : amount(data?.inventory.retail_value ?? 0)}</p>
                  <p className='mt-1 text-xs text-muted-foreground'>At retail price, not acquisition cost</p>
                </div>
                <div className='dashboard-metric-tile'>
                  <p className='text-xs text-muted-foreground'>Median stock cover</p>
                  <p className='mt-2 text-xl font-semibold tabular-nums'>{isPending || data?.inventory.days_on_hand == null ? '—' : `${number(data.inventory.days_on_hand)} days`}</p>
                  <p className='mt-1 text-xs text-muted-foreground'>Based on unexpired stock and POS demand</p>
                </div>
                <div className='dashboard-metric-tile'>
                  <p className='text-xs text-muted-foreground'>Low stock</p>
                  <p className='mt-2 text-xl font-semibold tabular-nums'>{isPending ? '—' : number(data?.inventory.low_stock ?? 0)}</p>
                  <p className='mt-1 text-xs text-muted-foreground'>At or below reorder level</p>
                </div>
                <div className='dashboard-metric-tile'>
                  <p className='text-xs text-muted-foreground'>Out of stock</p>
                  <p className='mt-2 text-xl font-semibold tabular-nums'>{isPending ? '—' : number(data?.attention.stockout_items ?? 0)}</p>
                  <p className='mt-1 text-xs text-muted-foreground'>No available units</p>
                </div>
              </div>
              <div className='border-t pt-4'>
                <div className='mb-3 flex items-center justify-between gap-3'>
                  <div>
                    <h3 className='text-sm font-semibold'>Expiry exposure</h3>
                    <p className='text-xs text-muted-foreground'>Tracked inventory lots by expiry window</p>
                  </div>
                  <Badge variant='outline'>{number(data?.inventory.expiry_tracked ?? 0)} tracked lots</Badge>
                </div>
                <div className='grid gap-2 sm:grid-cols-2 xl:grid-cols-5'>
                  {[
                    { label: 'Missing date', value: data?.inventory.missing_expiry ?? 0, tone: 'neutral' },
                    { label: 'Expired', value: data?.inventory.expired ?? 0, tone: 'danger' },
                    { label: '≤ 90 days', value: data?.inventory.critical_expiry ?? 0, tone: 'danger' },
                    { label: '91–365 days', value: data?.inventory.warning_expiry ?? 0, tone: 'warning' },
                    { label: '> 365 days', value: data?.inventory.expiry_green ?? 0, tone: 'healthy' },
                  ].map((item) => (
                    <div key={item.label} className='dashboard-expiry-tile'>
                      <span className='text-xs text-muted-foreground'>{item.label}</span>
                      <span className='mt-1 text-lg font-semibold tabular-nums'>{isPending ? '—' : number(item.value)}</span>
                    </div>
                  ))}
                </div>
              </div>
              <div className='flex flex-wrap items-center justify-between gap-3 border-t pt-4'>
                <div className='flex flex-wrap gap-x-5 gap-y-2 text-xs text-muted-foreground'>
                  <span>Slow-moving SKUs: <strong className='text-foreground'>{isPending ? '—' : number(data?.attention.slow_moving_items ?? 0)}</strong></span>
                  <span>Near-expiry stock value: <strong className='text-foreground'>{isPending ? '—' : amount(data?.attention.near_expiry_value ?? 0)}</strong></span>
                  <span>Slow-moving stock value: <strong className='text-foreground'>{isPending ? '—' : amount(data?.attention.slow_moving_stock_value ?? 0)}</strong></span>
                </div>
                <Button variant='outline' size='sm' asChild><Link to='/inventory'>Manage inventory <ArrowRight className='ml-2 size-4' /></Link></Button>
              </div>
            </CardContent>
          </Card>

          <Card className='dashboard-section-card'>
            <CardHeader>
              <CardTitle>Product performance & replenishment</CardTitle>
              <CardDescription>Fast-moving medicines and stock that needs purchasing attention</CardDescription>
            </CardHeader>
            <CardContent className='grid gap-6 xl:grid-cols-2'>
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
                          <TableCell className='text-right tabular-nums'>{number(product.packs)}</TableCell>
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
                    <p className='text-xs text-muted-foreground'>Items at or below configured reorder levels</p>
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
                          <p className='mt-1 text-xs text-muted-foreground'>Reorder at {number(product.reorder_level)} · 30-day demand {number(product.packs_30d)}</p>
                        </div>
                        <Badge variant='secondary' className='shrink-0'>{number(product.available_packs)} left</Badge>
                      </div>
                    ))}
                  </div>
                )}
              </section>
            </CardContent>
          </Card>

          <div className='flex flex-wrap items-center justify-between gap-3 border-t pt-3 text-xs text-muted-foreground'>
            <span>Sales and product demand use completed POS receipts. Rx/OTC split is withheld until reconciled product-level classification is available. Patient-level records are not displayed; gross margin requires acquisition cost.</span>
            <span>{data?.as_of ? `Data timestamp: ${dateTime(data.as_of, data.timezone)}` : 'Live API data'}</span>
          </div>
        </div>
      </Main>
    </>
  )
}
