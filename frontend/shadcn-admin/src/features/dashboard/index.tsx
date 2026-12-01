import {
  Activity,
  AlertCircle,
  AlertTriangle,
  BrainCircuit,
  CalendarClock,
  CheckCircle2,
  ClipboardCheck,
  ClipboardList,
  Clock3,
  CreditCard,
  DollarSign,
  FileText,
  Layers3,
  Package,
  PackageCheck,
  PackageX,
  RefreshCw,
  RotateCcw,
  ShoppingBag,
  ShoppingCart,
  Sparkles,
  Stethoscope,
  TrendingUp,
  Truck,
  Wallet,
  Workflow,
  type LucideIcon,
} from 'lucide-react'
import { useQuery } from '@tanstack/react-query'
import { Cell, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis, Area, AreaChart, CartesianGrid } from 'recharts'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'
import { Main } from '@/components/layout/main'
import { fetchDashboardSummary } from './api'
import './dashboard.css'

type Tone =
  | 'blue'
  | 'green'
  | 'violet'
  | 'orange'
  | 'purple'
  | 'red'
  | 'amber'
  | 'cyan'
  | 'pink'

type Kpi = {
  label: string
  description: string
  icon: LucideIcon
  tone: Tone
}

const kpis: Kpi[] = [
  {
    label: "Today's Revenue",
    description: 'Net sales for the selected period',
    icon: DollarSign,
    tone: 'blue',
  },
  {
    label: 'Gross Profit',
    description: 'Unavailable until reliable cost-of-goods data is exposed',
    icon: TrendingUp,
    tone: 'green',
  },
  {
    label: 'Transactions',
    description: 'Completed POS transactions',
    icon: ShoppingBag,
    tone: 'violet',
  },
  {
    label: 'Average Basket',
    description: 'Average value per completed sale',
    icon: Wallet,
    tone: 'orange',
  },
  {
    label: 'Inventory Value',
    description: 'Current on-hand stock at retail value',
    icon: Package,
    tone: 'purple',
  },
  {
    label: 'Low Stock Items',
    description: 'Products below reorder threshold',
    icon: PackageX,
    tone: 'red',
  },
  {
    label: 'Expiring Batches',
    description: 'Batches inside the expiry alert window',
    icon: CalendarClock,
    tone: 'amber',
  },
  {
    label: 'Stock Health',
    description: 'Share of tracked SKUs not below reorder level',
    icon: Activity,
    tone: 'cyan',
  },
]

const workflows: {
  title: string
  description: string
  icon: LucideIcon
  tone: Tone
  steps: string[]
}[] = [
  {
    title: 'Sales',
    description: 'POS transaction lifecycle',
    icon: CreditCard,
    tone: 'blue',
    steps: [
      'Customer order',
      'Product and stock validation',
      'Payment',
      'Completed sale and stock deduction',
    ],
  },
  {
    title: 'Procurement',
    description: 'Replenishment to goods receipt',
    icon: Truck,
    tone: 'orange',
    steps: [
      'Reorder alert',
      'Purchase recommendation',
      'Purchase order',
      'Supplier confirmation',
      'Goods receipt and batch registration',
    ],
  },
  {
    title: 'Inventory',
    description: 'Stock control and reconciliation',
    icon: Layers3,
    tone: 'purple',
    steps: [
      'Stock monitoring',
      'Batch and FEFO tracking',
      'Expiry monitoring',
      'Adjustment and reconciliation',
    ],
  },
  {
    title: 'Prescriptions',
    description: 'Pharmacist-controlled dispensing',
    icon: Stethoscope,
    tone: 'cyan',
    steps: [
      'Prescription received',
      'Validation',
      'Pharmacist review',
      'Dispensing and completion',
    ],
  },
  {
    title: 'Returns',
    description: 'Return review and disposition',
    icon: RotateCcw,
    tone: 'red',
    steps: [
      'Return request',
      'Eligibility check',
      'Product inspection',
      'Refund and inventory disposition',
    ],
  },
  {
    title: 'Mortarium AI',
    description: 'Evidence-led decision support',
    icon: BrainCircuit,
    tone: 'pink',
    steps: [
      'ERP data and context',
      'LangGraph / RAG analysis',
      'Forecast and risk detection',
      'Evidence-backed recommendation',
      'Human approval before ERP action',
    ],
  },
]

const metricGroups: {
  title: string
  description: string
  icon: LucideIcon
  tone: Tone
  metrics: string[]
}[] = [
  {
    title: 'Sales Analytics',
    description: 'Commercial performance',
    icon: ShoppingCart,
    tone: 'blue',
    metrics: [
      'Net Revenue',
      'Gross Profit',
      'Gross Margin',
      'Transactions',
      'Units Sold',
      'Average Basket Value',
      'Refund Rate',
      'Sales Growth',
      'Sales by Category',
      'Sales by Hour',
    ],
  },
  {
    title: 'Inventory Intelligence',
    description: 'Availability, movement and stock health',
    icon: PackageCheck,
    tone: 'purple',
    metrics: [
      'Inventory Value',
      'Stock Availability',
      'Low Stock Items',
      'Out of Stock Items',
      'Stock Turnover',
      'Days of Inventory',
      'Dead Stock Value',
      'Inventory Accuracy',
      'FEFO Compliance',
    ],
  },
  {
    title: 'Expiry Management',
    description: 'Batch-level expiry exposure',
    icon: CalendarClock,
    tone: 'amber',
    metrics: [
      'Expiring Batches',
      'Expired Stock Value',
      'Expiry Loss',
      'Batches Requiring Review',
    ],
  },
  {
    title: 'Procurement',
    description: 'Supplier and replenishment performance',
    icon: Truck,
    tone: 'orange',
    metrics: [
      'Pending Purchase Orders',
      'Pending Deliveries',
      'Purchase Value',
      'Supplier Lead Time',
      'Supplier Fulfillment Rate',
      'Reorder Recommendations',
    ],
  },
  {
    title: 'Pharmacy Operations',
    description: 'Daily workflow and service execution',
    icon: ClipboardList,
    tone: 'cyan',
    metrics: [
      'Open POS Shifts',
      'Returns Today',
      'Prescription Queue',
      'Pending Reviews',
      'Completed Transactions',
      'Pending Goods Receipts',
    ],
  },
  {
    title: 'Mortarium AI Intelligence',
    description: 'Forecasts, risks and recommendation quality',
    icon: Sparkles,
    tone: 'pink',
    metrics: [
      'Demand Forecast Accuracy',
      'Stockout Risk',
      'Expiry Risk',
      'Sales Anomaly Detection',
      'Replenishment Suggestions',
      'Recommendation Acceptance Rate',
    ],
  },
]

const aiQualityMetrics = [
  'Citation correctness',
  'Medication entity accuracy',
  'Negation preservation',
  'Clinical hallucination rate',
  'Patient-context isolation',
  'RU / EN retrieval quality',
]

const toneClasses: Record<Tone, { icon: string; badge: string; border: string }> = {
  blue: {
    icon: 'bg-blue-100 text-blue-700 dark:bg-blue-950 dark:text-blue-300',
    badge: 'border-blue-200 bg-blue-50 text-blue-700 dark:border-blue-900 dark:bg-blue-950/60 dark:text-blue-300',
    border: 'border-t-blue-500',
  },
  green: {
    icon: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300',
    badge: 'border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-900 dark:bg-emerald-950/60 dark:text-emerald-300',
    border: 'border-t-emerald-500',
  },
  violet: {
    icon: 'bg-violet-100 text-violet-700 dark:bg-violet-950 dark:text-violet-300',
    badge: 'border-violet-200 bg-violet-50 text-violet-700 dark:border-violet-900 dark:bg-violet-950/60 dark:text-violet-300',
    border: 'border-t-violet-500',
  },
  orange: {
    icon: 'bg-orange-100 text-orange-700 dark:bg-orange-950 dark:text-orange-300',
    badge: 'border-orange-200 bg-orange-50 text-orange-700 dark:border-orange-900 dark:bg-orange-950/60 dark:text-orange-300',
    border: 'border-t-orange-500',
  },
  purple: {
    icon: 'bg-purple-100 text-purple-700 dark:bg-purple-950 dark:text-purple-300',
    badge: 'border-purple-200 bg-purple-50 text-purple-700 dark:border-purple-900 dark:bg-purple-950/60 dark:text-purple-300',
    border: 'border-t-purple-500',
  },
  red: {
    icon: 'bg-red-100 text-red-700 dark:bg-red-950 dark:text-red-300',
    badge: 'border-red-200 bg-red-50 text-red-700 dark:border-red-900 dark:bg-red-950/60 dark:text-red-300',
    border: 'border-t-red-500',
  },
  amber: {
    icon: 'bg-amber-100 text-amber-700 dark:bg-amber-950 dark:text-amber-300',
    badge: 'border-amber-200 bg-amber-50 text-amber-700 dark:border-amber-900 dark:bg-amber-950/60 dark:text-amber-300',
    border: 'border-t-amber-500',
  },
  cyan: {
    icon: 'bg-cyan-100 text-cyan-700 dark:bg-cyan-950 dark:text-cyan-300',
    badge: 'border-cyan-200 bg-cyan-50 text-cyan-700 dark:border-cyan-900 dark:bg-cyan-950/60 dark:text-cyan-300',
    border: 'border-t-cyan-500',
  },
  pink: {
    icon: 'bg-pink-100 text-pink-700 dark:bg-pink-950 dark:text-pink-300',
    badge: 'border-pink-200 bg-pink-50 text-pink-700 dark:border-pink-900 dark:bg-pink-950/60 dark:text-pink-300',
    border: 'border-t-pink-500',
  },
}

function SectionHeading({
  eyebrow,
  title,
  description,
}: {
  eyebrow: string
  title: string
  description: string
}) {
  return (
    <div className='space-y-1'>
      <p className='text-xs font-semibold tracking-[0.14em] text-muted-foreground uppercase'>
        {eyebrow}
      </p>
      <h2 className='text-xl font-semibold tracking-tight'>{title}</h2>
      <p className='text-sm text-muted-foreground'>{description}</p>
    </div>
  )
}

function formatMetric(value: number | null | undefined, suffix = ''): string | null {
  if (value === null || value === undefined || !Number.isFinite(value)) return null
  return `${new Intl.NumberFormat(undefined, { maximumFractionDigits: 2 }).format(value)}${suffix}`
}

function EmptyMetric({
  label,
  description,
  icon: Icon,
  tone,
  value,
  loading,
  error,
}: Kpi & { value: string | null; loading: boolean; error: boolean }) {
  return (
    <Card className={`dashboard-kpi-card border-t-2 ${toneClasses[tone].border}`}>
      <CardContent className='flex min-h-36 flex-col justify-between gap-4 p-4'>
        <div className='flex items-start justify-between gap-3'>
          <div className='min-w-0 space-y-1'>
            <p className='text-sm font-medium'>{label}</p>
            <p className='text-xs leading-relaxed text-muted-foreground'>
              {description}
            </p>
          </div>
          <span className={`dashboard-kpi-icon ${toneClasses[tone].icon}`}>
            <Icon className='size-5' aria-hidden='true' />
          </span>
        </div>
        <div className='flex items-end justify-between gap-2'>
          <span className={`text-2xl font-semibold tracking-tight tabular-nums ${value ? '' : 'text-muted-foreground'}`}>
            {loading ? '…' : value ?? '—'}
          </span>
          <Badge variant='outline' className='text-[10px] font-medium'>
            {loading ? 'Loading' : error ? 'Unavailable' : value ? 'Live data' : 'Not available'}
          </Badge>
        </div>
      </CardContent>
    </Card>
  )
}

function DataPanel({
  title,
  description,
  icon: Icon,
  tone,
  details,
}: {
  title: string
  description: string
  icon: LucideIcon
  tone: Tone
  details?: { label: string; value: string }[]
}) {
  return (
    <Card className='dashboard-section-card h-full'>
      <CardHeader>
        <div className='flex items-center gap-2'>
          <span className={`grid size-9 place-items-center rounded-lg ${toneClasses[tone].icon}`}>
            <Icon className='size-4' aria-hidden='true' />
          </span>
          <div className='min-w-0'>
            <CardTitle>{title}</CardTitle>
            <CardDescription>{description}</CardDescription>
          </div>
        </div>
      </CardHeader>
      <CardContent>
        {details?.length ? (
          <ul className='space-y-3'>
            {details.map((item) => (
              <li key={item.label} className='flex items-center justify-between gap-3 border-b border-dashed pb-2 text-sm last:border-0 last:pb-0'>
                <span className='text-muted-foreground'>{item.label}</span>
                <span className='font-semibold tabular-nums'>{item.value}</span>
              </li>
            ))}
          </ul>
        ) : (
          <div className='flex min-h-44 flex-col items-center justify-center rounded-lg border border-dashed bg-muted/20 px-4 py-6 text-center'>
            <div className={`mb-3 grid size-10 place-items-center rounded-full ${toneClasses[tone].icon}`}>
              <Icon className='size-5' aria-hidden='true' />
            </div>
            <p className='text-sm font-medium'>Analytics will appear here</p>
            <p className='mt-1 max-w-xs text-xs leading-relaxed text-muted-foreground'>
              Live ERP data is not available for this metric yet. No sample
              figures are shown.
            </p>
          </div>
        )}
      </CardContent>
    </Card>
  )
}

function RevenueTrendPanel({
  rows,
}: {
  rows: { day: string; revenue: number }[]
}) {
  return (
    <Card className='dashboard-section-card h-full'>
      <CardHeader>
        <CardTitle>Revenue Trend</CardTitle>
        <CardDescription>Completed POS sales · Last 30 days</CardDescription>
      </CardHeader>
      <CardContent>
        {rows.length ? (
          <div className='h-56 w-full'>
            <ResponsiveContainer width='100%' height='100%'>
              <AreaChart data={rows} margin={{ top: 8, right: 8, left: -18, bottom: 0 }}>
                <defs>
                  <linearGradient id='dashboardRevenueFill' x1='0' y1='0' x2='0' y2='1'>
                    <stop offset='0%' stopColor='#3B82F6' stopOpacity={0.28} />
                    <stop offset='95%' stopColor='#3B82F6' stopOpacity={0.02} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray='3 3' vertical={false} stroke='var(--border)' />
                <XAxis dataKey='day' tick={{ fontSize: 10 }} tickLine={false} axisLine={false} minTickGap={24} />
                <YAxis tick={{ fontSize: 10 }} tickLine={false} axisLine={false} />
                <Tooltip formatter={(value) => [formatMetric(Number(value)), 'Revenue']} />
                <Area type='monotone' dataKey='revenue' stroke='#3B82F6' strokeWidth={2} fill='url(#dashboardRevenueFill)' />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        ) : (
          <div className='flex min-h-44 items-center justify-center rounded-lg border border-dashed bg-muted/20 p-5 text-center text-sm text-muted-foreground'>
            No completed POS sales in this reporting window.
          </div>
        )}
      </CardContent>
    </Card>
  )
}

function CategoryPanel({
  rows,
}: {
  rows: { category: string; revenue: number; lines: number; packs: number }[]
}) {
  const colors = ['#8B5CF6', '#06B6D4', '#F59E0B', '#16A34A', '#EC4899']
  return (
    <Card className='dashboard-section-card h-full'>
      <CardHeader>
        <CardTitle>Sales by Category</CardTitle>
        <CardDescription>Legacy Rx / OTC dispensing classification</CardDescription>
      </CardHeader>
      <CardContent>
        {rows.length ? (
          <>
            <div className='h-44'>
              <ResponsiveContainer width='100%' height='100%'>
                <PieChart>
                  <Pie data={rows} dataKey='revenue' nameKey='category' innerRadius={48} outerRadius={72} paddingAngle={3}>
                    {rows.map((row, index) => <Cell key={row.category} fill={colors[index % colors.length]} />)}
                  </Pie>
                  <Tooltip formatter={(value) => [formatMetric(Number(value)), 'Revenue']} />
                </PieChart>
              </ResponsiveContainer>
            </div>
            <ul className='space-y-2'>
              {rows.map((row, index) => (
                <li key={row.category} className='flex items-center justify-between gap-2 text-xs'>
                  <span className='flex items-center gap-2 text-muted-foreground'>
                    <span className='size-2 rounded-full' style={{ backgroundColor: colors[index % colors.length] }} />
                    {row.category}
                  </span>
                  <span className='font-medium tabular-nums'>{formatMetric(row.revenue)}</span>
                </li>
              ))}
            </ul>
          </>
        ) : (
          <div className='flex min-h-44 items-center justify-center rounded-lg border border-dashed bg-muted/20 p-5 text-center text-sm text-muted-foreground'>
            No category sales data is available for this period.
          </div>
        )}
      </CardContent>
    </Card>
  )
}

export function Dashboard() {
  const dashboardQuery = useQuery({
    queryKey: ['pharmacy-dashboard-summary'],
    queryFn: fetchDashboardSummary,
    staleTime: 30_000,
    refetchInterval: 60_000,
    retry: 1,
  })
  const summary = dashboardQuery.data
  const kpiValues = [
    formatMetric(summary?.sales.today),
    null,
    formatMetric(summary?.sales.orders_30d),
    formatMetric(summary?.sales.average_order_value_30d),
    formatMetric(summary?.inventory.retail_value),
    formatMetric(summary?.inventory.low_stock),
    formatMetric((summary?.inventory.expiry_red ?? 0) + (summary?.inventory.expiry_yellow ?? 0)),
    formatMetric(summary?.inventory.stock_health_pct, '%'),
  ]


  return (
    <Main>
      <div className='pharmaviyum-dashboard space-y-7'>
        <header className='flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between'>
          <div className='space-y-1'>
            <div className='flex flex-wrap items-center gap-2'>
              <Badge variant='outline' className='gap-1.5 border-emerald-200 text-emerald-700 dark:border-emerald-900 dark:text-emerald-300'>
                <span className='size-1.5 rounded-full bg-emerald-500' />
                Single pharmacy
              </Badge>
              <span className='text-xs text-muted-foreground'>Pharmacy Intelligence</span>
            </div>
            <h1 className='text-2xl font-bold tracking-tight sm:text-3xl'>
              Dashboard
            </h1>
            <p className='max-w-2xl text-sm text-muted-foreground'>
              Your pharmacy at a glance — financial performance, stock health,
              daily operations and AI decision support.
            </p>
          </div>
          <div className='flex flex-wrap items-center gap-2'>
            <span className='text-xs text-muted-foreground'>Today · Rolling 30 days</span>
            <Button variant='outline' size='sm' onClick={() => void dashboardQuery.refetch()} disabled={dashboardQuery.isFetching}>
              <RefreshCw className={`mr-2 size-4 ${dashboardQuery.isFetching ? 'animate-spin' : ''}`} />
              Refresh
            </Button>
          </div>
        </header>

        <section aria-labelledby='kpi-heading' className='space-y-3'>
          <SectionHeading
            eyebrow='Executive overview'
            title='Pharmacy performance'
            description='Live tenant-scoped sales and inventory indicators. Unsupported metrics remain unavailable until their source data is reliable.'
          />
          <h2 id='kpi-heading' className='sr-only'>Key performance indicators</h2>
          <div className='grid gap-3 sm:grid-cols-2 xl:grid-cols-4'>
            {kpis.map((kpi, index) => (
              <EmptyMetric
                key={kpi.label}
                {...kpi}
                value={kpiValues[index]}
                loading={dashboardQuery.isPending}
                error={Boolean(dashboardQuery.error)}
              />
            ))}
          </div>
        </section>

        <section className='space-y-3' aria-labelledby='analytics-heading'>
          <SectionHeading
            eyebrow='Business intelligence'
            title='Sales & financial analytics'
            description='Revenue, profitability, basket trends and category mix.'
          />
          <h2 id='analytics-heading' className='sr-only'>Sales and financial analytics</h2>
          <div className='grid gap-4 xl:grid-cols-5'>
            <div className='xl:col-span-3'>
              <RevenueTrendPanel rows={summary?.sales.daily_revenue ?? []} />
            </div>
            <div className='xl:col-span-2'>
              <CategoryPanel rows={summary?.sales.by_category ?? []} />
            </div>
            <div className='xl:col-span-3'>
              <DataPanel
                title='Sales Activity'
                description='Hourly and daily transaction patterns'
                icon={Activity}
                tone='cyan'
              />
            </div>
            <div className='xl:col-span-2'>
              <DataPanel
                title='Financial Performance'
                description='Gross margin, refunds and net revenue'
                icon={Wallet}
                tone='green'
              />
            </div>
          </div>
        </section>

        {dashboardQuery.error && (
          <div role='alert' className='rounded-lg border border-destructive/30 bg-destructive/5 p-3 text-sm text-destructive'>
            Dashboard data could not be loaded: {dashboardQuery.error.message}
          </div>
        )}

        <section className='space-y-3' aria-labelledby='action-center-heading'>
          <SectionHeading
            eyebrow='Daily execution'
            title='Pharmacy Action Center'
            description='Prioritized work queue for exceptions that need staff attention.'
          />
          <h2 id='action-center-heading' className='sr-only'>Pharmacy action center</h2>
          <Card className='dashboard-section-card'>
            <CardContent className='grid gap-3 p-4 sm:grid-cols-2 xl:grid-cols-4'>
              {[
                { label: 'Stockout items', icon: AlertCircle, tone: 'red' as Tone, value: formatMetric(summary?.attention.stockout_items) },
                { label: 'Expiring batches to review', icon: CalendarClock, tone: 'amber' as Tone, value: formatMetric((summary?.inventory.expiry_red ?? 0) + (summary?.inventory.expiry_yellow ?? 0)) },
                { label: 'Reorder recommendations', icon: Truck, tone: 'orange' as Tone, value: formatMetric(summary?.reorder_attention.length) },
                { label: 'Prescriptions this month', icon: ClipboardCheck, tone: 'cyan' as Tone, value: formatMetric(summary?.prescriptions.month) },
                { label: 'Open POS shifts', icon: CreditCard, tone: 'violet' as Tone, value: null },
                { label: 'Returns awaiting review', icon: RotateCcw, tone: 'red' as Tone, value: null },
                { label: 'Purchase orders awaiting action', icon: ShoppingCart, tone: 'blue' as Tone, value: null },
                { label: 'AI recommendations awaiting approval', icon: BrainCircuit, tone: 'pink' as Tone, value: null },
              ].map((item) => (
                <div key={item.label} className='flex items-center gap-3 rounded-lg border bg-card p-3'>
                  <span className={`grid size-9 shrink-0 place-items-center rounded-lg ${toneClasses[item.tone].icon}`}>
                    <item.icon className='size-4' aria-hidden='true' />
                  </span>
                  <div className='min-w-0 flex-1'>
                    <p className='text-sm font-medium'>{item.label}</p>
                    <p className='text-xs text-muted-foreground'>{item.value === null ? 'Queue endpoint not available' : 'Live from dashboard API'}</p>
                  </div>
                  <Badge variant='outline'>{item.value ?? '—'}</Badge>
                </div>
              ))}
            </CardContent>
          </Card>
        </section>

        <section className='space-y-3' aria-labelledby='workflow-heading'>
          <SectionHeading
            eyebrow='End-to-end business processes'
            title='Workflow Operations Center'
            description='Six connected workflows for a single pharmacy, from the first event to completion.'
          />
          <h2 id='workflow-heading' className='sr-only'>Workflow operations center</h2>
          <div className='grid gap-4 md:grid-cols-2 xl:grid-cols-3'>
            {workflows.map((workflow) => (
              <Card key={workflow.title} className={`dashboard-section-card border-t-2 ${toneClasses[workflow.tone].border}`}>
                <CardHeader className='pb-3'>
                  <div className='flex items-start justify-between gap-3'>
                    <div className='flex items-center gap-3'>
                      <span className={`grid size-10 place-items-center rounded-xl ${toneClasses[workflow.tone].icon}`}>
                        <workflow.icon className='size-5' aria-hidden='true' />
                      </span>
                      <div>
                        <CardTitle>{workflow.title}</CardTitle>
                        <CardDescription>{workflow.description}</CardDescription>
                      </div>
                    </div>
                    <Badge variant='outline' className={toneClasses[workflow.tone].badge}>
                      Planned
                    </Badge>
                  </div>
                </CardHeader>
                <CardContent>
                  <ol className='space-y-2.5'>
                    {workflow.steps.map((step, index) => (
                      <li key={step} className='flex items-start gap-2.5 text-sm'>
                        <span className={`mt-0.5 grid size-5 shrink-0 place-items-center rounded-full text-[10px] font-semibold ${toneClasses[workflow.tone].icon}`}>
                          {index + 1}
                        </span>
                        <span className='text-muted-foreground'>{step}</span>
                      </li>
                    ))}
                  </ol>
                  <div className='mt-4 flex items-center justify-between border-t pt-3 text-xs text-muted-foreground'>
                    <span>Active items</span>
                    <span className='font-semibold tabular-nums'>—</span>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        </section>

        <section className='space-y-3' aria-labelledby='inventory-heading'>
          <SectionHeading
            eyebrow='Stock intelligence'
            title='Inventory & Expiry Health'
            description='Availability, replenishment, turnover, FEFO and expiry exposure.'
          />
          <h2 id='inventory-heading' className='sr-only'>Inventory and expiry health</h2>
          <div className='grid gap-4 lg:grid-cols-3'>
            <DataPanel
              title='Inventory Health'
              description='Current availability and reorder exposure'
              icon={PackageCheck}
              tone='purple'
              details={[
                { label: 'Tracked SKUs', value: formatMetric(summary?.inventory.tracked_skus) ?? '—' },
                { label: 'Low stock items', value: formatMetric(summary?.inventory.low_stock) ?? '—' },
                { label: 'Stockout items', value: formatMetric(summary?.attention.stockout_items) ?? '—' },
                { label: 'Stock health', value: formatMetric(summary?.inventory.stock_health_pct, '%') ?? '—' },
              ]}
            />
            <DataPanel
              title='Expiry Exposure'
              description='Batch expiry horizon and potential write-offs'
              icon={CalendarClock}
              tone='amber'
              details={[
                { label: 'Expiring batches (≤ 12 months)', value: formatMetric((summary?.inventory.expiry_red ?? 0) + (summary?.inventory.expiry_yellow ?? 0)) ?? '—' },
                { label: 'Expired stock retail value', value: formatMetric(summary?.inventory.expired_value) ?? '—' },
                { label: 'Missing expiry dates', value: formatMetric(summary?.inventory.missing_expiry) ?? '—' },
                { label: 'Critical expiry records', value: formatMetric(summary?.inventory.expiry_red) ?? '—' },
              ]}
            />
            <DataPanel
              title='Stock Movement'
              description='Stock coverage, demand and slow-moving products'
              icon={Package}
              tone='green'
              details={[
                { label: 'Median days on hand', value: formatMetric(summary?.inventory.days_on_hand) ?? '—' },
                { label: '30-day demand (packs)', value: formatMetric(summary?.inventory.demand_30d_packs) ?? '—' },
                { label: 'Slow-moving items', value: formatMetric(summary?.attention.slow_moving_items) ?? '—' },
                { label: 'Slow-moving stock value', value: formatMetric(summary?.attention.slow_moving_stock_value) ?? '—' },
              ]}
            />
          </div>
        </section>

        <section className='space-y-3' aria-labelledby='metrics-heading'>
          <SectionHeading
            eyebrow='Metric catalogue'
            title='Operational metric library'
            description='The complete metric set is grouped by business domain, not crowded into the executive KPI row.'
          />
          <h2 id='metrics-heading' className='sr-only'>Operational metric library</h2>
          <div className='grid gap-3 md:grid-cols-2 xl:grid-cols-3'>
            {metricGroups.map((group) => (
              <Card key={group.title} className='dashboard-section-card'>
                <CardHeader className='pb-3'>
                  <div className='flex items-center gap-2'>
                    <span className={`grid size-8 place-items-center rounded-lg ${toneClasses[group.tone].icon}`}>
                      <group.icon className='size-4' aria-hidden='true' />
                    </span>
                    <div>
                      <CardTitle className='text-sm'>{group.title}</CardTitle>
                      <CardDescription>{group.description}</CardDescription>
                    </div>
                  </div>
                </CardHeader>
                <CardContent>
                  <ul className='grid gap-2'>
                    {group.metrics.map((metric) => (
                      <li key={metric} className='flex items-center justify-between gap-2 border-b border-dashed pb-2 text-xs last:border-0 last:pb-0'>
                        <span className='text-muted-foreground'>{metric}</span>
                        <span className='font-medium text-muted-foreground tabular-nums'>—</span>
                      </li>
                    ))}
                  </ul>
                </CardContent>
              </Card>
            ))}
          </div>
        </section>

        <section className='space-y-3' aria-labelledby='ai-quality-heading'>
          <SectionHeading
            eyebrow='AI governance & evaluation'
            title='Mortarium AI Quality'
            description='Evaluation-only quality indicators for RAG and clinical assistant behavior. These are not sales KPIs.'
          />
          <h2 id='ai-quality-heading' className='sr-only'>Mortarium AI quality metrics</h2>
          <Card className='dashboard-section-card border-t-2 border-t-pink-500'>
            <CardHeader>
              <div className='flex items-center gap-2'>
                <span className={`grid size-9 place-items-center rounded-lg ${toneClasses.pink.icon}`}>
                  <BrainCircuit className='size-5' aria-hidden='true' />
                </span>
                <div>
                  <CardTitle>RAG & Clinical Safety Evaluation</CardTitle>
                  <CardDescription>
                    Ragas-assisted evaluation with deterministic pharmaceutical checks and synthetic, de-identified test cases.
                  </CardDescription>
                </div>
              </div>
            </CardHeader>
            <CardContent>
              <div className='grid gap-3 sm:grid-cols-2 xl:grid-cols-3'>
                {aiQualityMetrics.map((metric) => (
                  <div key={metric} className='flex items-center justify-between gap-2 rounded-lg border bg-muted/20 p-3'>
                    <span className='text-sm font-medium'>{metric}</span>
                    <Badge variant='outline'>Not evaluated</Badge>
                  </div>
                ))}
              </div>
              <div className='mt-4 flex items-start gap-2 rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs leading-relaxed text-amber-900 dark:border-amber-900 dark:bg-amber-950/30 dark:text-amber-200'>
                <AlertTriangle className='mt-0.5 size-4 shrink-0' aria-hidden='true' />
                <p>
                  Clinical evaluation must use approved test datasets and controlled evaluators.
                  Patient-identifiable data must not be sent to external LLM judges.
                </p>
              </div>
            </CardContent>
          </Card>
        </section>

        <section className='grid gap-4 lg:grid-cols-2' aria-label='Pharmacy health and recent activity'>
          <Card className='dashboard-section-card'>
            <CardHeader>
              <div className='flex items-center gap-2'>
                <span className={`grid size-9 place-items-center rounded-lg ${toneClasses.green.icon}`}>
                  <CheckCircle2 className='size-5' aria-hidden='true' />
                </span>
                <div>
                  <CardTitle>Pharmacy Health</CardTitle>
                  <CardDescription>Transparent operational health dimensions</CardDescription>
                </div>
              </div>
            </CardHeader>
            <CardContent className='space-y-3'>
              {[
                { label: 'Sales Health', icon: TrendingUp },
                { label: 'Inventory Health', icon: Package },
                { label: 'Operations Health', icon: Workflow },
                { label: 'Compliance Health', icon: FileText },
              ].map((item) => (
                <div key={item.label} className='flex items-center justify-between rounded-lg border p-3'>
                  <span className='flex items-center gap-2 text-sm font-medium'>
                    <item.icon className='size-4 text-muted-foreground' />
                    {item.label}
                  </span>
                  <Badge variant='outline'>Not calculated</Badge>
                </div>
              ))}
              <p className='text-xs text-muted-foreground'>
                A composite score will only be introduced after its formula, source data and thresholds are approved.
              </p>
            </CardContent>
          </Card>

          <Card className='dashboard-section-card'>
            <CardHeader>
              <div className='flex items-center gap-2'>
                <span className={`grid size-9 place-items-center rounded-lg ${toneClasses.blue.icon}`}>
                  <Clock3 className='size-5' aria-hidden='true' />
                </span>
                <div>
                  <CardTitle>Recent Activity</CardTitle>
                  <CardDescription>Sales, receipts, adjustments and workflow events</CardDescription>
                </div>
              </div>
            </CardHeader>
            <CardContent>
              <div className='flex min-h-36 flex-col items-center justify-center rounded-lg border border-dashed bg-muted/20 p-5 text-center'>
                <ClipboardList className='mb-2 size-6 text-muted-foreground' aria-hidden='true' />
                <p className='text-sm font-medium'>No activity to display</p>
                <p className='mt-1 text-xs text-muted-foreground'>
                  Recent events will appear here when the activity feed is connected.
                </p>
              </div>
            </CardContent>
          </Card>
        </section>

        <footer className='flex flex-col gap-1 border-t pt-4 text-xs text-muted-foreground sm:flex-row sm:items-center sm:justify-between'>
          <span>Pharmaviyum · Single Pharmacy Dashboard</span>
          <span>{summary ? `Updated ${new Date(summary.as_of).toLocaleString()} · ${summary.timezone}` : dashboardQuery.error ? 'Dashboard API unavailable' : 'Loading live dashboard data'}</span>
        </footer>
      </div>
    </Main>
  )
}
