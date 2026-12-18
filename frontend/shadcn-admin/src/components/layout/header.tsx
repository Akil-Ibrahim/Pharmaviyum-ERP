import { useEffect, useState } from 'react'
import { Link, useLocation } from '@tanstack/react-router'
import {
  Activity,
  Bell,
  BookOpen,
  CircleHelp,
  FileText,
  Search as SearchIcon,
  Settings,
  UserRound,
} from 'lucide-react'
import { useProfileStore } from '@/stores/profile-store'
import { cn } from '@/lib/utils'
import { useSearch } from '@/context/search-provider'
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar'
import { Button } from '@/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from '@/components/ui/popover'
import { Separator } from '@/components/ui/separator'
import { useProfileAvatar } from '@/features/settings/profile/use-profile-avatar'
import { ThemeSwitch } from '@/components/theme-switch'
import { getNavIconColor, useTheme } from '@/context/theme-provider'

type HeaderProps = React.HTMLAttributes<HTMLElement> & {
  fixed?: boolean
  ref?: React.Ref<HTMLElement>
}

const documentationUrl =
  'https://github.com/Akil-Ibrahim/Pharmaviyum-ERP/blob/main/docs/README.md'
const setupGuideUrl =
  'https://github.com/Akil-Ibrahim/Pharmaviyum-ERP/blob/main/docs/guides/ENVIRONMENT_SETUP.md'
const operationsGuideUrl =
  'https://github.com/Akil-Ibrahim/Pharmaviyum-ERP/blob/main/docs/operations/INCIDENT_RUNBOOK.md'

export function Header({ className, fixed, children, ...props }: HeaderProps) {
  const [offset, setOffset] = useState(0)
  const profile = useProfileStore((state) => state.profile)
  const { avatarUrl } = useProfileAvatar()
  const { setOpen: setSearchOpen } = useSearch()
  const { navigationIconColor } = useTheme()
  const isSystemStatusActive = useLocation({
    select: (location) => location.pathname === '/system-status',
  })
  const headerActionColor = getNavIconColor(navigationIconColor)
  const headerActionStyle = {
    color: headerActionColor,
    '--header-action-color': headerActionColor,
  } as React.CSSProperties
  const headerActionClassName =
    'transition-colors duration-200 ease-out hover:bg-[color-mix(in_srgb,var(--header-action-color)_8%,transparent)] hover:text-[var(--header-action-color)] focus-visible:ring-[var(--header-action-color)] data-[state=open]:bg-[color-mix(in_srgb,var(--header-action-color)_10%,transparent)] data-[state=open]:text-[var(--header-action-color)] dark:hover:bg-[color-mix(in_srgb,var(--header-action-color)_16%,transparent)]'
  const fullName = [profile.firstName, profile.lastName]
    .filter(Boolean)
    .join(' ')
  const initials =
    [profile.firstName, profile.lastName]
      .filter(Boolean)
      .map((part) => part[0])
      .join('')
      .toUpperCase() || 'IA'

  useEffect(() => {
    const onScroll = () => {
      setOffset(document.body.scrollTop || document.documentElement.scrollTop)
    }
    document.addEventListener('scroll', onScroll, { passive: true })
    return () => document.removeEventListener('scroll', onScroll)
  }, [])

  return (
    <header
      className={cn(
        'z-50 h-14',
        fixed && 'header-fixed peer/header sticky top-0 w-[inherit]',
        offset > 10 && fixed ? 'shadow' : 'shadow-none',
        className
      )}
      {...props}
    >
      <div
        className={cn(
          'relative flex h-full items-center gap-2 px-3 sm:gap-3 sm:px-4',
          offset > 10 &&
            fixed &&
            'after:absolute after:inset-0 after:-z-10 after:bg-background/20 after:backdrop-blur-lg'
        )}
      >
        {children}
        <div className='ms-auto flex min-w-0 items-center gap-0.5 sm:gap-1'>
          <div className='hidden sm:block'>
            <ThemeSwitch />
          </div>
          <Button
            type='button'
            variant='ghost'
            size='icon'
            aria-label='Search'
            title='Search'
            className={headerActionClassName}
            style={headerActionStyle}
            onClick={() => setSearchOpen(true)}
          >
            <SearchIcon className='size-4' />
          </Button>
          <Popover>
            <PopoverTrigger asChild>
              <Button
                type='button'
                variant='ghost'
                size='icon'
                aria-label='Notifications'
                title='Notifications'
                className={headerActionClassName}
                style={headerActionStyle}
              >
                <Bell className='size-4' />
              </Button>
            </PopoverTrigger>
            <PopoverContent align='end' className='w-80'>
              <div className='space-y-1'>
                <p className='text-sm font-medium'>Notifications</p>
                <p className='text-xs text-muted-foreground'>
                  You’re all caught up. New notifications will appear here.
                </p>
              </div>
              <Separator className='my-3' />
              <div className='flex flex-col items-center gap-2 py-6 text-center'>
                <span className='flex size-10 items-center justify-center rounded-full bg-muted'>
                  <Bell className='size-5 text-muted-foreground' />
                </span>
                <p className='text-sm font-medium'>No notifications yet</p>
                <p className='max-w-56 text-xs text-muted-foreground'>
                  There are no new notifications to show.
                </p>
              </div>
            </PopoverContent>
          </Popover>
          <Button
            asChild
            variant='ghost'
            size='icon'
            className={cn(
              headerActionClassName,
              isSystemStatusActive &&
                'bg-[color-mix(in_srgb,var(--header-action-color)_10%,transparent)] text-[var(--header-action-color)]'
            )}
            style={headerActionStyle}
          >
            <Link
              to='/system-status'
              aria-label='System Status'
              title='System Status'
              aria-current={isSystemStatusActive ? 'page' : undefined}
            >
              <Activity className='size-4' />
            </Link>
          </Button>
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button
                type='button'
                variant='ghost'
                size='icon'
                aria-label='Help'
                title='Help'
                className={headerActionClassName}
                style={headerActionStyle}
              >
                <CircleHelp className='size-4' />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align='end' className='w-60'>
              <DropdownMenuLabel>Help & Documentation</DropdownMenuLabel>
              <DropdownMenuSeparator />
              <DropdownMenuItem asChild>
                <a href={documentationUrl} target='_blank' rel='noreferrer'>
                  <BookOpen />
                  Documentation
                </a>
              </DropdownMenuItem>
              <DropdownMenuItem asChild>
                <a href={setupGuideUrl} target='_blank' rel='noreferrer'>
                  <FileText />
                  Setup & deployment guide
                </a>
              </DropdownMenuItem>
              <DropdownMenuItem asChild>
                <a href={operationsGuideUrl} target='_blank' rel='noreferrer'>
                  <Activity />
                  Operations runbook
                </a>
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
          <Separator orientation='vertical' className='mx-1 h-5' />
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <button
                type='button'
                aria-label='Open profile menu'
                className={cn(
                  'group flex max-w-full items-center gap-2 rounded-md p-1 text-start outline-none transition-colors duration-200 ease-out hover:bg-[color-mix(in_srgb,var(--header-action-color)_8%,transparent)] focus-visible:ring-2 focus-visible:ring-[var(--header-action-color)] data-[state=open]:bg-[color-mix(in_srgb,var(--header-action-color)_10%,transparent)] dark:hover:bg-[color-mix(in_srgb,var(--header-action-color)_16%,transparent)]'
                )}
                style={headerActionStyle}
              >
                <Avatar
                  className='size-8 shrink-0'
                  style={{ '--header-action-color': headerActionColor } as React.CSSProperties}
                >
                  <AvatarImage src={avatarUrl} alt={fullName} />
                  <AvatarFallback
                    className='bg-[color-mix(in_srgb,var(--header-action-color)_10%,transparent)] text-xs font-semibold'
                    style={{
                      color: headerActionColor,
                      '--header-action-color': headerActionColor,
                    } as React.CSSProperties}
                  >
                    {initials}
                  </AvatarFallback>
                </Avatar>
                <span className='hidden min-w-0 sm:grid'>
                  <span className='truncate text-sm leading-5 font-medium'>
                    {fullName}
                  </span>
                </span>
              </button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align='end' className='w-56'>
              <div className='flex items-center gap-2 px-2 py-2'>
                <Avatar className='size-9 shrink-0'>
                  <AvatarImage src={avatarUrl} alt={fullName} />
                  <AvatarFallback className='bg-primary/10 text-xs font-semibold text-primary'>
                    {initials}
                  </AvatarFallback>
                </Avatar>
                <div className='grid min-w-0'>
                  <span className='truncate text-sm font-medium'>
                    {fullName}
                  </span>
                </div>
              </div>
              <DropdownMenuSeparator />
              <DropdownMenuItem asChild>
                <Link to='/settings'>
                  <UserRound />
                  Profile
                </Link>
              </DropdownMenuItem>
              <DropdownMenuItem asChild>
                <Link to='/settings/appearance'>
                  <Settings />
                  Settings
                </Link>
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </div>
    </header>
  )
}
