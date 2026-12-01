import { createFileRoute } from '@tanstack/react-router'
import { Main } from '@/components/layout/main'

function EmptyDashboard() {
  return <Main aria-label='Dashboard' className='min-h-[60vh]' />
}

export const Route = createFileRoute('/_authenticated/')({
  component: EmptyDashboard,
})
