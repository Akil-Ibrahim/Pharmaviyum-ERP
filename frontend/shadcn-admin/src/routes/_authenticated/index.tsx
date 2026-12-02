import { createFileRoute } from '@tanstack/react-router'
import { Main } from '@/components/layout/main'

function EmptyDashboard() {
  return (
    <Main
      aria-labelledby='dashboard-placeholder-title'
      className='flex min-h-[60vh] flex-col items-center justify-center text-center'
    >
      <div className='max-w-xl space-y-2'>
        <h1
          id='dashboard-placeholder-title'
          className='text-2xl font-semibold tracking-tight'
        >
          Dashboard
        </h1>
        <p className='text-sm text-muted-foreground'>
          The dashboard is being redesigned. The new pharmacy overview will be
          added here later.
        </p>
      </div>
    </Main>
  )
}

export const Route = createFileRoute('/_authenticated/')({
  component: EmptyDashboard,
})
