import { Outlet } from '@tanstack/react-router'
import { Monitor, Bell, Palette, UserRound } from 'lucide-react'
import { Separator } from '@/components/ui/separator'
import { Main } from '@/components/layout/main'
import { PageHeader } from '@/components/page-header'
import { SidebarNav } from './components/sidebar-nav'

const sidebarNavItems = [
  {
    title: 'Profile',
    href: '/settings',
    icon: <UserRound size={18} />,
  },
  {
    title: 'Appearance',
    href: '/settings/appearance',
    icon: <Palette size={18} />,
  },
  {
    title: 'Notifications',
    href: '/settings/notifications',
    icon: <Bell size={18} />,
  },
  {
    title: 'Display',
    href: '/settings/display',
    icon: <Monitor size={18} />,
  },
]

export function Settings() {
  return (
    <Main fixed>
      <PageHeader
        title='General Settings'
        description='Manage your profile and application preferences.'
      />
      <Separator className='my-4 lg:my-6' />
      <div
        className='flex min-h-0 min-w-0 flex-1 flex-col gap-4 overflow-y-auto lg:flex-row lg:gap-8 lg:overflow-hidden'
      >
        <aside className='w-full shrink-0 lg:sticky lg:top-0 lg:w-52 xl:w-56'>
          <SidebarNav items={sidebarNavItems} />
        </aside>
        <div
          className='min-h-0 w-full min-w-0 flex-1 px-0.5 pb-4 lg:overflow-y-auto lg:px-1 lg:pb-6'
        >
          <Outlet />
        </div>
      </div>
    </Main>
  )
}
