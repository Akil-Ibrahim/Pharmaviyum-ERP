import {
  Activity,
  AlertCircle,
  AlertTriangle,
  ArrowDownRight,
  ArrowUpRight,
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
  Pill,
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
import { useState } from 'react'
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
    description: 'Revenue less cost of goods sold',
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
    description: 'Current on-hand stock at cost',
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
    label: 'Stock Availability',
    description: 'Share of active products in stock',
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

function EmptyMetric({
  label,
  description,
  icon: Icon,
  tone,
}: Kpi) {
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
          <span className='text-2xl font-semibold tracking-tight text-muted-foreground tabular-nums'>
            —
          </span>
          <Badge variant='outline' className='text-[10px] font-medium'>
            Awaiting data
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
}: {
  title: string
  description: string
  icon: LucideIcon
  tone: Tone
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
        <div className='flex min-h-44 flex-col items-center justify-center rounded-lg border border-dashed bg-muted/20 px-4 py-6 text-center'>
          <div className={`mb-3 grid size-10 place-items-center rounded-full ${toneClasses[tone].icon}`}>
            <Icon className='size-5' aria-hidden='true' />
          </div>
          <p className='text-sm font-medium'>Analytics will appear here</p>
          <p className='mt-1 max-w-xs text-xs leading-relaxed text-muted-foreground'>
            Live ERP data is not connected to this dashboard view yet. No sample
            figures are shown.
          </p>
        </div>
      </CardContent>
    </Card>
  )
}

export function Dashboard() {
  const [period, setPeriod] = useState('30d')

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
            <label htmlFor='dashboard-period' className='text-xs font-medium text-muted-foreground'>
              Reporting period
            </label>
            <select
              id='dashboard-period'
              value={period}
              onChange={(event) => setPeriod(event.target.value)}
              className='h-9 rounded-md border border-input bg-background px-3 text-sm shadow-xs outline-none focus-visible:ring-2 focus-visible:ring-ring'
            >
              <option value='today'>Today</option>
              <option value='7d'>Last 7 days</option>
              <option value='30d'>Last 30 days</option>
              <option value='90d'>Last 90 days</option>
            </select>
            <Button variant='outline' size='sm' disabled>
              <RefreshCw className='mr-2 size-4' />
              Refresh
            </Button>
          </div>
        </header>

        <section aria-labelledby='kpi-heading' className='space-y-3'>
          <SectionHeading
            eyebrow='Executive overview'
            title='Pharmacy performance'
            description='Eight decision-making KPIs. Values will populate when live ERP endpoints are connected.'
          />
          <h2 id='kpi-heading' className='sr-only'>Key performance indicators</h2>
          <div className='grid gap-3 sm:grid-cols-2 xl:grid-cols-4'>
            {kpis.map((kpi) => (
              <EmptyMetric key={kpi.label} {...kpi} />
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
              <DataPanel
                title='Revenue & Gross Profit'
                description='Net revenue and gross profit over time'
                icon={TrendingUp}
                tone='blue'
              />
            </div>
            <div className='xl:col-span-2'>
              <DataPanel
                title='Sales by Category'
                description='Prescription, OTC, vitamins and other categories'
                icon={Layers3}
                tone='violet'
              />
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
                { label: 'Critical stock alerts', icon: AlertCircle, tone: 'red' as Tone },
                { label: 'Expiring batches to review', icon: CalendarClock, tone: 'amber' as Tone },
                { label: 'Pending goods receipts', icon: Truck, tone: 'orange' as Tone },
                { label: 'Prescription reviews', icon: ClipboardCheck, tone: 'cyan' as Tone },
                { label: 'Open POS shifts', icon: CreditCard, tone: 'violet' as Tone },
                { label: 'Returns awaiting review', icon: RotateCcw, tone: 'red' as Tone },
                { label: 'Purchase orders awaiting action', icon: ShoppingCart, tone: 'blue' as Tone },
                { label: 'AI recommendations awaiting approval', icon: BrainCircuit, tone: 'pink' as Tone },
              ].map((item) => (
                <div key={item.label} className='flex items-center gap-3 rounded-lg border bg-card p-3'>
                  <span className={`grid size-9 shrink-0 place-items-center rounded-lg ${toneClasses[item.tone].icon}`}>
                    <item.icon className='size-4' aria-hidden='true' />
                  </span>
                  <div className='min-w-0 flex-1'>
                    <p className='text-sm font-medium'>{item.label}</p>
                    <p className='text-xs text-muted-foreground'>Live queue not connected</p>
                  </div>
                  <Badge variant='outline'>—</Badge>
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
              description='Available, low, out-of-stock and overstock items'
              icon={PackageCheck}
              tone='purple'
            />
            <DataPanel
              title='Expiry Exposure'
              description='Batch expiry horizon and potential write-offs'
              icon={CalendarClock}
              tone='amber'
            />
            <DataPanel
              title='Stock Movement'
              description='Turnover, days of inventory and dead stock'
              icon={Package}
              tone='green'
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
          <span>Selected period: {period === 'today' ? 'Today' : period === '7d' ? 'Last 7 days' : period === '90d' ? 'Last 90 days' : 'Last 30 days'} · Live data connection pending</span>
        </footer>
      </div>
    </Main>
  )
}
