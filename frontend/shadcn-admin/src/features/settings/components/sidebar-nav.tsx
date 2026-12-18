import type { JSX } from 'react'
import { Link, useLocation, useNavigate } from '@tanstack/react-router'
import { cn } from '@/lib/utils'
import { buttonVariants } from '@/components/ui/button'
import { ScrollArea } from '@/components/ui/scroll-area'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'

type SidebarNavProps = React.HTMLAttributes<HTMLElement> & {
  items: {
    href: string
    title: string
    icon: JSX.Element
  }[]
}

export function SidebarNav({ className, items, ...props }: SidebarNavProps) {
  const { pathname } = useLocation()
  const navigate = useNavigate()
  const currentPath = pathname.replace(/\/+$/, '') || '/'

  const handleSelect = (path: string) => {
    navigate({ to: path })
  }

  return (
    <>
      <div className='px-0 py-1 md:hidden'>
        <Select value={currentPath} onValueChange={handleSelect}>
          <SelectTrigger className='h-10 w-full'>
            <SelectValue placeholder='Settings section' />
          </SelectTrigger>
          <SelectContent>
            {items.map((item) => (
              <SelectItem key={item.href} value={item.href}>
                <div className='flex items-center gap-3 py-1'>
                  <span
                    aria-hidden='true'
                    className='flex size-5 items-center justify-center'
                  >
                    {item.icon}
                  </span>
                  <span>{item.title}</span>
                </div>
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      <ScrollArea
        orientation='horizontal'
        type='auto'
        className='hidden w-full min-w-0 bg-transparent py-1 md:block lg:overflow-visible'
      >
        <nav
          aria-label='Settings navigation'
          className={cn(
            'flex w-max min-w-full gap-1 py-1 lg:w-full lg:min-w-0 lg:flex-col',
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
                  buttonVariants({ variant: 'ghost' }),
                  'h-9 shrink-0 justify-start whitespace-nowrap transition-colors',
                  isActive
                    ? 'bg-muted text-foreground hover:bg-accent'
                    : 'text-muted-foreground hover:bg-accent hover:text-foreground'
                )}
              >
                <span
                  aria-hidden='true'
                  className='me-2 flex size-5 items-center justify-center'
                >
                  {item.icon}
                </span>
                {item.title}
              </Link>
            )
          })}
        </nav>
      </ScrollArea>
    </>
  )
}
