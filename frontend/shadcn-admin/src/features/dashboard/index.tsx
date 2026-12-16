import { Main } from '@/components/layout/main'

/** Temporary landing page while the pharmacy dashboard is redesigned. */
export function Dashboard() {
  return (
    <Main fixed className='flex-1'>
      <section className='flex min-h-[60vh] flex-col items-center justify-center gap-3 px-6 text-center'>
        <div className='flex size-14 items-center justify-center rounded-2xl bg-muted text-muted-foreground'>
          <span className='text-2xl font-semibold' aria-hidden='true'>
            P
          </span>
        </div>
        <h1 className='text-xl font-semibold tracking-tight'>Dashboard</h1>
        <p className='max-w-md text-sm text-muted-foreground'>
          The dashboard is being redesigned. The new pharmacy overview will appear here.
        </p>
      </section>
    </Main>
  )
}
