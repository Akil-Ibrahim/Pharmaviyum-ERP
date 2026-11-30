import { LayoutDashboard } from 'lucide-react'
import { ConfigDrawer } from '@/components/config-drawer'
import { Header } from '@/components/layout/header'
import { Main } from '@/components/layout/main'
import { ThemeSwitch } from '@/components/theme-switch'

export function Dashboard() {
  return (
    <>
      <Header>
        <ThemeSwitch />
        <ConfigDrawer />
      </Header>
      <Main>
        <div className='space-y-2'>
          <h1 className='text-2xl font-semibold tracking-tight'>Dashboard</h1>
          <section
            aria-labelledby='dashboard-empty-title'
            className='mx-auto flex min-h-[360px] max-w-2xl flex-col items-center justify-center rounded-xl border border-dashed bg-card/50 px-6 py-12 text-center'
          >
            <div className='mb-4 flex size-12 items-center justify-center rounded-full bg-muted text-muted-foreground'>
              <LayoutDashboard aria-hidden='true' className='size-6' />
            </div>
            <h2
              id='dashboard-empty-title'
              className='text-lg font-semibold tracking-tight'
            >
              No dashboard widgets yet
            </h2>
            <p className='mt-2 max-w-md text-sm text-muted-foreground'>
              Dashboard insights will appear here when widgets are enabled. Use
              the sidebar to continue with pharmacy operations.
            </p>
          </section>
        </div>
      </Main>
    </>
  )
}
