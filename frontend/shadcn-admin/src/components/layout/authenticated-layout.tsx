import { Outlet } from '@tanstack/react-router'
import { getCookie } from '@/lib/cookies'
import { cn } from '@/lib/utils'
import { LayoutProvider } from '@/context/layout-provider'
import { SearchProvider } from '@/context/search-provider'
import { Header } from '@/components/layout/header'
import { AppSidebar } from '@/components/layout/app-sidebar'
import { SkipToMain } from '@/components/skip-to-main'
import { Separator } from '@/components/ui/separator'
import {
  SidebarInset,
  SidebarProvider,
  SidebarTrigger,
} from '@/components/ui/sidebar'

type AuthenticatedLayoutProps = {
  children?: React.ReactNode
}

export function AuthenticatedLayout({ children }: AuthenticatedLayoutProps) {
  const defaultOpen = getCookie('sidebar_state') !== 'false'
  return (
    <SearchProvider>
      <LayoutProvider>
        <SidebarProvider defaultOpen={defaultOpen}>
          <SkipToMain />
          <AppSidebar />
          <SidebarInset
            className={cn(
              // Set content container, so we can use container queries
              '@container/content',

              // Fixed layouts must remain constrained to the viewport.
              'has-data-[layout=fixed]:h-svh',
              'has-data-[layout=fixed]:min-h-0',
              'has-data-[layout=fixed]:overflow-hidden',

              // Account for inset sidebar margins without allowing content to
              // expand the viewport-sized layout.
              'peer-data-[variant=inset]:has-data-[layout=fixed]:h-[calc(100svh-(var(--spacing)*4))]'
            )}
          >
            <Header fixed className='border-b bg-background'>
              <SidebarTrigger
                variant='outline'
                aria-label='Toggle navigation sidebar'
                title='Toggle navigation sidebar'
                className={
                  'max-md:scale-125 border-red-200 text-red-600 hover:border-red-300 hover:bg-red-50 hover:text-red-700 focus-visible:ring-red-500/50 dark:border-red-800 dark:text-red-400 dark:hover:bg-red-950/40 dark:hover:text-red-300'
                }
              />
              <Separator orientation='vertical' className='h-6' />
            </Header>
            <div
              id='content'
              tabIndex={-1}
              className='min-w-0 focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2'
            >
              {children ?? <Outlet />}
            </div>
          </SidebarInset>
        </SidebarProvider>
      </LayoutProvider>
    </SearchProvider>
  )
}
