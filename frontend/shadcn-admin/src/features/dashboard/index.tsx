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
          <p className='text-sm text-muted-foreground'>
            Dashboard content will appear here.
          </p>
        </div>
      </Main>
    </>
  )
}
