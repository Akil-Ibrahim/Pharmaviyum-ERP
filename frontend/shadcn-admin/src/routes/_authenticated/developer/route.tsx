import { Link, Outlet, createFileRoute } from '@tanstack/react-router'
import {
  Activity,
  Bot,
  Bug,
  ClipboardCheck,
  FlaskConical,
  LayoutDashboard,
} from 'lucide-react'

const sections = [
  { label: 'Overview', to: '/developer', icon: LayoutDashboard, exact: true },
  { label: 'QA Copilot', to: '/developer/qa-copilot', icon: Bot },
  {
    label: 'Agentic Testing',
    to: '/developer/agentic-testing',
    icon: FlaskConical,
  },
  {
    label: 'QA Intelligence',
    to: '/developer/qa-intelligence',
    icon: Bug,
  },
  {
    label: 'Test Runs & Evidence',
    to: '/developer/test-runs',
    icon: ClipboardCheck,
  },
  {
    label: 'System & Agent Logs',
    to: '/developer/agent-logs',
    icon: Activity,
  },
] as const

export const Route = createFileRoute('/_authenticated/developer')({
  component: DeveloperWorkspaceLayout,
})

function DeveloperWorkspaceLayout() {
  return (
    <div className='flex min-h-0 flex-1 flex-col'>
      <nav
        aria-label='Developer Workspace'
        className='border-b bg-background px-3 sm:px-4'
      >
        <div className='flex min-w-0 gap-1 overflow-x-auto py-2'>
          {sections.map(({ label, to, icon: Icon, ...activeOptions }) => (
            <Link
              key={label}
              to={to}
              activeOptions={activeOptions}
              activeProps={{
                className:
                  'bg-accent text-accent-foreground font-medium',
                'aria-current': 'page',
              }}
              className='inline-flex shrink-0 items-center gap-2 rounded-md px-3 py-2 text-sm text-muted-foreground transition-colors hover:bg-accent/60 hover:text-foreground'
            >
              <Icon className='size-4' />
              {label}
            </Link>
          ))}
        </div>
      </nav>
      <Outlet />
    </div>
  )
}
