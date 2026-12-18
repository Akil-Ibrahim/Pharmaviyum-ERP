import type { JSX } from 'react'
import { Link, useLocation } from '@tanstack/react-router'
import { cn } from '@/lib/utils'
import { getNavIconColor, useTheme } from '@/context/theme-provider'

type SidebarNavProps = React.HTMLAttributes<HTMLElement> & {
  items: {
    href: string
    title: string
    icon: JSX.Element
  }[]
}

export function SidebarNav({ className, items, ...props }: SidebarNavProps) {
  const { pathname } = useLocation()
  const { navigationIconColor } = useTheme()
  const iconColor = getNavIconColor(navigationIconColor)
  const currentPath = pathname.replace(/\\/+$/, '') || '/'

  return (
    <nav
      aria-label='Settings navigation'
      className={cn(
        'flex w-full min-w-0 flex-col gap-1 overflow-x-auto py-1 md:flex-row lg:flex-col',
        className
      )}
      {...props}
    >
      {items.map((item) => {
        const isActive = currentPath === item.href

        return (
          <Link
            key={item.href}
            to={item.href}
            aria-current={isActive ? 'page' : undefined}
            className={cn(
              'flex h-auto min-h-10 w-full shrink-0 items-center gap-2.5 rounded-xl px-3 py-2 text-start transition-colors duration-150',
              'hover:bg-sidebar-accent md:w-auto lg:w-full',
              'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2'
            )}
          >
            <span
              aria-hidden='true'
              className={cn(
                'flex size-8 shrink-0 items-center justify-center rounded-lg transition-colors duration-150 [&>svg]:size-5',
                isActive ? 'text-white' : 'bg-transparent'
              )}
              style={
                isActive
                  ? { backgroundColor: iconColor }
                  : { color: iconColor }
              }
            >
              {item.icon}
            </span>
            <span className='min-w-0 flex-1 whitespace-normal break-words text-sm leading-normal font-medium text-sidebar-foreground'>
              {item.title}
            </span>
          </Link>
        )
      })}
    </nav>
  )
}
