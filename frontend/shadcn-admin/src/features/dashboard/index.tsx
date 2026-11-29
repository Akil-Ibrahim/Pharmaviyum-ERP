import { useQuery } from '@tanstack/react-query'
import { Link } from '@tanstack/react-router'
import {
  AlertTriangle,
  ArrowDownRight,
  ArrowRight,
  ArrowUpRight,
  Package,
  RefreshCw,
  ShoppingCart,
  Users,
} from 'lucide-react'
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
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat('en-US', {
      timeZone,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    })
      .formatToParts(new Date(asOf))
      .map((part) => [part.type, part.value])
  )
  const endUtc = Date.UTC(
    Number(parts.year),
    Number(parts.month) - 1,
    Number(parts.day)
  )

  return Array.from({ length: 30 }, (_, index) => {
    const date = new Date(endUtc - (29 - index) * 86_400_000)
    const day = date.toISOString().slice(0, 10)
    return { day, revenue: revenueByDay.get(day) ?? 0 }
  })
}

function EmptyState({ children }: { children: string }) {
  return (
    <div className='flex min-h-28 items-center justify-center rounded-lg border border-dashed px-4 text-center text-sm text-muted-foreground'>
      {children}
    </div>
  )
}

function KpiCard({
  label,
  value,
  detail,
  icon: Icon,
  tone,
  trend,
}: {
  label: string
  value: string
  detail: string
  icon: typeof Package
  tone: 'green' | 'blue' | 'violet'
  trend?: number | null
}) {
  return (
    <Card className='dashboard-kpi-card'>
      <CardContent className='flex items-start justify-between gap-3 p-4 sm:p-5'>
        <div className='min-w-0'>
          <p className='text-sm font-medium text-muted-foreground'>{label}</p>
          <p className='mt-2 truncate text-2xl font-semibold tracking-tight tabular-nums sm:text-[1.75rem]'>
            {value}
          </p>
          <div className='mt-2 flex min-h-5 flex-wrap items-center gap-x-2 text-xs'>
            {trend != null && (
              <span
                className={
                  trend > 0
                    ? 'font-semibold text-emerald-600 dark:text-emerald-400'
                    : trend < 0
                      ? 'font-semibold text-destructive'
                      : 'font-medium text-muted-foreground'
                }
              >
                {trend > 0 ? <ArrowUpRight className='mr-0.5 inline size-3.5' /> : null}
                {trend < 0 ? <ArrowDownRight className='mr-0.5 inline size-3.5' /> : null}
                {trend > 0 ? '+' : ''}{decimal(trend)}%
              </span>
            )}
            <span className='text-muted-foreground'>{detail}</span>
          </div>
        </div>
        <div className={`dashboard-kpi-icon dashboard-kpi-icon--${tone}`}>
          <Icon className='size-5' aria-hidden='true' />
        </div>
      </CardContent>
    </Card>
  )
}

function CircularMetric({
  label,
  value,
  detail,
  tone,
  kind = 'percent',
}: {
  label: string
  value: number | null
  detail: string
  tone: 'green' | 'blue' | 'amber'
  kind?: 'percent' | 'days'
}) {
  const valid = value != null && Number.isFinite(value)
  // Percent metrics have a bounded 0–100 scale. Stock-cover days are unbounded,
  // so keep their ring neutral rather than implying an arbitrary 100-day ceiling.
  const normalized = valid && kind === 'percent' ? Math.max(0, Math.min(100, value)) : 0
  const display =
    !valid ? '—' : kind === 'days' ? decimal(value) : `${Math.round(value)}%`

  return (
    <Card className='dashboard-health-card'>
      <CardContent className='flex min-w-0 items-center gap-4 p-4 sm:p-5'>
        <div
          className={`dashboard-ring dashboard-ring--${tone}`}
          style={{ '--dashboard-ring-value': `${normalized}%` } as React.CSSProperties}
          role='img'
          aria-label={valid ? `${label}: ${display}` : `${label}: unavailable`}
        >
          <div className='dashboard-ring__inner'>
            <span>{display}</span>
            {kind === 'days' && <small>days</small>}
          </div>
        </div>
        <div className='min-w-0'>
          <p className='text-sm font-semibold tracking-tight'>{label}</p>
          <p className='mt-1 text-xs leading-relaxed text-muted-foreground'>{detail}</p>
        </div>
      </CardContent>
    </Card>
  )
}

export function Dashboard() {
  const { data, error, isError, isPending, isFetching, refetch } = useQuery({
    queryKey: ['dashboard', 'summary'],
    queryFn: () => apiFetch<DashboardSummary>('/api/v1/dashboard/summary'),
    staleTime: 60_000,
    retry: 1,
  })

  const trend = data
    ? completeDailyRevenue(data.sales.daily_revenue, data.as_of, data.timezone)
    : []
  const expiryRiskShare =
    data && data.inventory.expiry_tracked > 0
      ? ((data.inventory.expiry_red + data.inventory.expiry_yellow) /
          data.inventory.expiry_tracked) *
        100
      : null

  return (
    <>
      <Header>
        <ThemeSwitch />
        <ConfigDrawer />
      </Header>
      <Main>
        <div className='pharmaviyum-dashboard pharmacy-dashboard-page space-y-5'>
          <section className='flex flex-wrap items-end justify-between gap-3'>
            <div className='min-w-0'>
              <p className='text-xs font-semibold uppercase tracking-[0.14em] text-muted-foreground'>
                Pharmaviyum ERP · Pharmacy operations
              </p>
              <h1 className='mt-1 text-2xl font-semibold tracking-tight sm:text-3xl'>
                Dashboard
              </h1>
              <p className='mt-1 text-sm text-muted-foreground'>
                Sales performance, stock availability and expiry control
              </p>
              {data?.as_of && (
                <p className='mt-1.5 text-xs text-muted-foreground'>
                  Updated {dateTime(data.as_of, data.timezone)}
                </p>
              )}
            </div>
            <div className='flex shrink-0 items-center gap-2'>
              <Badge variant='outline' className='h-9 rounded-lg px-3 font-medium'>
                Rolling 30 days
              </Badge>
              <Button
                variant='outline'
                size='sm'
                onClick={() => void refetch()}
                disabled={isFetching}
                aria-label='Refresh dashboard'
              >
                <RefreshCw className={`size-4 ${isFetching ? 'animate-spin' : ''}`} />
              </Button>
              <Button size='sm' asChild>
                <Link to='/pos'>
                  <ShoppingCart className='mr-2 size-4' />
                  Open Sale
                </Link>
              </Button>
            </div>
          </section>

          {isError && (
            <div
              role='alert'
              className='flex flex-wrap items-center justify-between gap-3 rounded-lg border border-destructive/30 bg-destructive/5 p-4 text-sm'
            >
              <span>
                {error instanceof Error
                  ? error.message
                  : 'Unable to load dashboard metrics.'}
              </span>
              <Button variant='outline' size='sm' onClick={() => void refetch()}>
                Retry
              </Button>
            </div>
          )}

          <section
            aria-label='Key performance indicators'
            className='grid gap-3 sm:grid-cols-2 xl:grid-cols-3'
          >
            {isPending || !data ? (
              Array.from({ length: 3 }, (_, index) => (
                <Skeleton key={index} className='h-32 rounded-xl' />
              ))
            ) : (
              <>
                <KpiCard
                  label='Sales revenue'
                  value={amount(data.sales.revenue_30d)}
                  detail={data.sales.revenue_growth_30d == null ? 'comparison unavailable' : 'vs previous 30 days'}
                  icon={ShoppingCart}
                  tone='green'
                  trend={data.sales.revenue_growth_30d}
                />
                <KpiCard
                  label='Active patients'
                  value={number(data.patients.active)}
                  detail='active patients'
                  icon={Users}
                  tone='blue'
                />
                <KpiCard
                  label='Inventory retail value'
                  value={amount(data.inventory.retail_value)}
                  detail='sellable stock at retail price'
                  icon={Package}
                  tone='violet'
                />
              </>
            )}
          </section>

          <section
            aria-label='Inventory health metrics'
            className='grid gap-3 lg:grid-cols-3'
          >
            {isPending || !data ? (
              Array.from({ length: 3 }, (_, index) => (
                <Skeleton key={index} className='h-32 rounded-xl' />
              ))
            ) : (
              <>
                <CircularMetric
                  label='Stock health'
                  value={data.inventory.stock_health_pct}
                  tone='green'
                  detail={`${number(data.inventory.tracked_skus)} tracked SKUs · above reorder level`}
                />
                <CircularMetric
                  label='Median stock cover'
                  value={data.inventory.days_on_hand}
                  kind='days'
                  tone='blue'
                  detail='Based on unexpired stock and completed POS demand'
                />
                <CircularMetric
                  label='Expiry-risk share'
                  value={expiryRiskShare}
                  tone='amber'
                  detail={`${number(data.inventory.expiry_red)} critical · ${number(data.inventory.expiry_yellow)} watch · of ${number(data.inventory.expiry_tracked)} tracked lots`}
                />
              </>
            )}
          </section>

          <section className='grid min-w-0 gap-4 xl:grid-cols-[minmax(0,1.35fr)_minmax(340px,0.85fr)]'>
            <Card className='dashboard-section-card min-w-0'>
              <CardHeader className='flex flex-row flex-wrap items-start justify-between gap-3'>
                <div>
                  <CardTitle>Sales revenue trend</CardTitle>
                  <CardDescription>
                    Completed POS revenue · last 30 days
                  </CardDescription>
                </div>
                <Badge variant='secondary'>30D</Badge>
              </CardHeader>
              <CardContent>
                {isPending || !data ? (
                  <Skeleton className='h-64 w-full' />
                ) : data.sales.orders_30d === 0 ? (
                  <EmptyState>No completed POS sales were recorded in the last 30 days.</EmptyState>
                ) : (
                  <div
                    className='h-64 w-full'
                    role='img'
                    aria-label='Daily completed POS revenue for the last 30 days'
                  >
                    <ResponsiveContainer width='100%' height='100%'>
                      <AreaChart data={trend} margin={{ top: 8, right: 8, bottom: 0, left: 0 }}>
                        <defs>
                          <linearGradient id='dashboardRevenueFill' x1='0' y1='0' x2='0' y2='1'>
                            <stop offset='0%' stopColor='var(--primary)' stopOpacity={0.2} />
                            <stop offset='95%' stopColor='var(--primary)' stopOpacity={0.01} />
                          </linearGradient>
                        </defs>
                        <CartesianGrid strokeDasharray='3 3' vertical={false} className='stroke-border' />
                        <XAxis
                          dataKey='day'
                          tickLine={false}
                          axisLine={false}
                          fontSize={11}
                          minTickGap={24}
                          tickFormatter={formatBusinessDay}
                        />
                        <YAxis
                          tickLine={false}
                          axisLine={false}
                          width={58}
                          fontSize={11}
                          tickFormatter={amount}
                        />
                        <Tooltip
                          labelFormatter={(value) => formatBusinessDay(String(value))}
                          formatter={(value) => [amount(Number(value)), 'Revenue']}
                        />
                        <Area
                          type='monotone'
                          dataKey='revenue'
                          stroke='var(--primary)'
                          strokeWidth={2.5}
                          fill='url(#dashboardRevenueFill)'
                          activeDot={{ r: 4 }}
                        />
                      </AreaChart>
                    </ResponsiveContainer>
                  </div>
                )}
              </CardContent>
            </Card>

            <Card className='dashboard-section-card min-w-0'>
              <CardHeader>
                <CardTitle>Inventory at a glance</CardTitle>
                <CardDescription>Availability and expiry exposure</CardDescription>
              </CardHeader>
              <CardContent className='space-y-4'>
                {isPending || !data ? (
                  <div className='space-y-3'>
                    <Skeleton className='h-14 w-full' />
                    <Skeleton className='h-14 w-full' />
                    <Skeleton className='h-14 w-full' />
                  </div>
                ) : (
                  <>
                    <div className='dashboard-inventory-stat'>
                      <div>
                        <p className='text-sm font-medium'>Low stock</p>
                        <p className='text-xs text-muted-foreground'>At or below reorder level</p>
                      </div>
                      <span className='text-lg font-semibold tabular-nums'>{number(data.inventory.low_stock)}</span>
                    </div>
                    <div className='dashboard-inventory-stat'>
                      <div>
                        <p className='text-sm font-medium'>Out of stock</p>
                        <p className='text-xs text-muted-foreground'>No unexpired available units</p>
                      </div>
                      <span className='text-lg font-semibold tabular-nums'>{number(data.attention.stockout_items)}</span>
                    </div>
                    <div className='dashboard-inventory-stat'>
                      <div>
                        <p className='text-sm font-medium'>Near-expiry stock value</p>
                        <p className='text-xs text-muted-foreground'>Next 12 months</p>
                      </div>
                      <span className='text-lg font-semibold tabular-nums'>{amount(data.attention.near_expiry_value)}</span>
                    </div>
                    <div className='rounded-lg border p-3'>
                      <div className='mb-2 flex items-center justify-between gap-2'>
                        <p className='text-xs font-semibold text-muted-foreground'>Expiry distribution</p>
                        <span className='text-xs text-muted-foreground'>{number(data.inventory.expiry_tracked)} lots</span>
                      </div>
                      <div className='flex h-2.5 overflow-hidden rounded-full bg-muted' aria-label='Expiry distribution'>
                        {data.inventory.expiry_tracked > 0 && (
                          <>
                            <span className='bg-destructive' style={{ width: `${(data.inventory.expiry_red / data.inventory.expiry_tracked) * 100}%` }} />
                            <span className='bg-amber-500' style={{ width: `${(data.inventory.expiry_yellow / data.inventory.expiry_tracked) * 100}%` }} />
                            <span className='bg-emerald-500' style={{ width: `${(data.inventory.expiry_green / data.inventory.expiry_tracked) * 100}%` }} />
                          </>
                        )}
                      </div>
                      <div className='mt-3 grid grid-cols-2 gap-2 text-xs sm:grid-cols-4'>
                        <span className='text-muted-foreground'>Critical <strong className='text-foreground'>{number(data.inventory.expiry_red)}</strong></span>
                        <span className='text-muted-foreground'>Watch <strong className='text-foreground'>{number(data.inventory.expiry_yellow)}</strong></span>
                        <span className='text-muted-foreground'>Healthy <strong className='text-foreground'>{number(data.inventory.expiry_green)}</strong></span>
                        <span className='text-muted-foreground'>Missing date <strong className='text-foreground'>{number(data.inventory.missing_expiry)}</strong></span>
                      </div>
                    </div>
                    <Button variant='outline' size='sm' className='w-full' asChild>
                      <Link to='/inventory'>
                        Manage inventory <ArrowRight className='ml-2 size-4' />
                      </Link>
                    </Button>
                  </>
                )}
              </CardContent>
            </Card>
          </section>

          <section className='grid min-w-0 gap-4 xl:grid-cols-2'>
            <Card className='dashboard-section-card min-w-0'>
              <CardHeader className='flex flex-row items-start justify-between gap-3'>
                <div>
                  <CardTitle>Medicines needing attention</CardTitle>
                  <CardDescription>Products at or below configured reorder levels</CardDescription>
                </div>
                <AlertTriangle className='size-5 text-amber-600' aria-hidden='true' />
              </CardHeader>
              <CardContent>
                {isPending || !data ? (
                  <div className='space-y-3'>
                    <Skeleton className='h-10 w-full' />
                    <Skeleton className='h-10 w-full' />
                    <Skeleton className='h-10 w-full' />
                  </div>
                ) : data.reorder_attention.length === 0 ? (
                  <EmptyState>No products currently require reorder attention.</EmptyState>
                ) : (
                  <div className='overflow-x-auto'>
                    <Table>
                      <TableHeader>
                        <TableRow>
                          <TableHead>Medicine</TableHead>
                          <TableHead className='text-right'>Available</TableHead>
                          <TableHead className='text-right'>Cover</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {data.reorder_attention.slice(0, 5).map((product) => (
                          <TableRow key={product.id}>
                            <TableCell className='max-w-48 truncate font-medium'>{product.name}</TableCell>
                            <TableCell className='text-right tabular-nums'>{decimal(product.available_packs)} packs</TableCell>
                            <TableCell className='text-right tabular-nums'>
                              {product.days_on_hand == null ? '—' : `${decimal(product.days_on_hand)} d`}
                            </TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  </div>
                )}
                <Button variant='ghost' size='sm' className='mt-3 px-0' asChild>
                  <Link to='/inventory'>
                    View inventory <ArrowRight className='ml-2 size-4' />
                  </Link>
                </Button>
              </CardContent>
            </Card>

            <Card className='dashboard-section-card min-w-0'>
              <CardHeader>
                <CardTitle>Top-selling medicines</CardTitle>
                <CardDescription>Ranked by completed POS packs this month</CardDescription>
              </CardHeader>
              <CardContent>
                {isPending || !data ? (
                  <div className='space-y-3'>
                    <Skeleton className='h-10 w-full' />
                    <Skeleton className='h-10 w-full' />
                    <Skeleton className='h-10 w-full' />
                  </div>
                ) : data.top_products.length === 0 ? (
                  <EmptyState>No product sales have been recorded yet.</EmptyState>
                ) : (
                  <div className='overflow-x-auto'>
                    <Table>
                      <TableHeader>
                        <TableRow>
                          <TableHead>Medicine</TableHead>
                          <TableHead className='text-right'>Packs sold</TableHead>
                          <TableHead className='text-right'>Stock units</TableHead>
                        </TableRow>
                      </TableHeader>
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
                  </div>
                )}
              </CardContent>
            </Card>
          </section>

          <footer className='flex flex-wrap items-center justify-between gap-2 border-t pt-3 text-xs text-muted-foreground'>
            <span>Metrics use tenant-scoped inventory and completed POS transactions. No sample data is displayed.</span>
            <span>{data?.as_of ? `Data timestamp: ${dateTime(data.as_of, data.timezone)}` : 'Live API data'}</span>
          </footer>
        </div>
      </Main>
    </>
  )
}
