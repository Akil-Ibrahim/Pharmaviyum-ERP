import { useState, type ElementType, type ReactNode } from 'react'
import { Link, useLocation } from '@tanstack/react-router'
import { ChevronRight } from 'lucide-react'
import { getNavIconColor, useTheme } from '@/context/theme-provider'
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from '@/components/ui/collapsible'
import {
  SidebarGroup,
  SidebarGroupLabel,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarMenuSub,
  SidebarMenuSubButton,
  SidebarMenuSubItem,
  useSidebar,
} from '@/components/ui/sidebar'
import { Badge } from '../ui/badge'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '../ui/dropdown-menu'
import {
  type NavCollapsible,
  type NavItem,
  type NavLink,
  type NavGroup as NavGroupProps,
} from './types'

const inactiveNavItemClassName =
  'text-sidebar-foreground hover:bg-sidebar-accent hover:text-sidebar-accent-foreground'

export function NavGroup({ title, items }: NavGroupProps) {
  const { state, isMobile } = useSidebar()
  const href = useLocation({ select: (location) => location.href })

  return (
    <SidebarGroup>
      <SidebarGroupLabel className='h-7 px-3 text-[11px] font-semibold tracking-[0.08em] text-muted-foreground uppercase'>
        {title}
      </SidebarGroupLabel>
      <SidebarMenu className='gap-1 group-data-[collapsible=icon]:items-center'>
        {items.map((item) => {
          const key = item.url ?? item.title

          if (!item.items)
            return <SidebarMenuLink key={key} item={item} href={href} />

          if (state === 'collapsed' && !isMobile)
            return (
              <SidebarMenuCollapsedDropdown
                key={key}
                item={item}
                href={href}
              />
            )

          return <SidebarMenuCollapsible key={key} item={item} href={href} />
        })}
      </SidebarMenu>
    </SidebarGroup>
  )
}

function NavBadge({ children }: { children: ReactNode }) {
  return (
    <Badge className='ms-auto rounded-md border border-primary/15 bg-primary/10 px-1.5 py-0 text-[10px] font-bold text-primary shadow-none group-data-[collapsible=icon]:hidden'>
      {children}
    </Badge>
  )
}

function NavIcon({
  icon: Icon,
  active = false,
  size = 'md',
}: {
  icon?: ElementType
  active?: boolean
  size?: 'sm' | 'md'
}) {
  const { navigationIconColor } = useTheme()
  const iconColor = getNavIconColor(navigationIconColor)
  if (!Icon) return null

  return (
    <span
      className={[
        'flex shrink-0 items-center justify-center rounded-lg transition-colors duration-150',
        size === 'sm' ? 'size-7 [&>svg]:size-4' : 'size-8 [&>svg]:size-5',
        active ? 'text-white' : 'bg-transparent',
      ].join(' ')}
      style={
        active
          ? { backgroundColor: iconColor }
          : { color: iconColor }
      }
    >
      <Icon />
    </span>
  )
}

function SidebarMenuLink({ item, href }: { item: NavLink; href: string }) {
  const { setOpenMobile } = useSidebar()
  const isDisabled = item.disabled || !item.url
  const isActive = !isDisabled && isPathActive(href, item.url)
  const disabledReason =
    item.disabledReason ?? 'This page is not available yet.'

  if (isDisabled) {
    return (
      <SidebarMenuItem>
        <SidebarMenuButton
          disabled
          aria-label={`${item.title}. ${disabledReason}`}
          title={disabledReason}
          tooltip={item.title}
          className='h-auto min-h-10 items-center gap-2.5 rounded-xl px-3 py-2 text-sidebar-foreground opacity-60'
        >
          <NavIcon icon={item.icon} />
          <span className='min-w-0 flex-1 whitespace-normal break-words text-sm leading-normal font-medium'>
            {item.title}
          </span>
        </SidebarMenuButton>
      </SidebarMenuItem>
    )
  }

  return (
    <SidebarMenuItem>
      <SidebarMenuButton
        asChild
        isActive={isActive}
        tooltip={item.title}
        className={[
          'relative h-auto min-h-10 items-center gap-2.5 rounded-xl px-3 py-2 transition-colors duration-150 group-data-[collapsible=icon]:mx-auto group-data-[collapsible=icon]:flex group-data-[collapsible=icon]:size-8! group-data-[collapsible=icon]:min-h-8 group-data-[collapsible=icon]:min-w-8 group-data-[collapsible=icon]:items-center group-data-[collapsible=icon]:justify-center group-data-[collapsible=icon]:gap-0 group-data-[collapsible=icon]:p-0!',
          isActive
            ? 'bg-sidebar-accent text-sidebar-accent-foreground shadow-none hover:bg-sidebar-accent'
            : inactiveNavItemClassName,
        ].join(' ')}
      >
        <Link to={item.url!} onClick={() => setOpenMobile(false)}>
          <NavIcon icon={item.icon} active={isActive} />
          <span className='min-w-0 flex-1 whitespace-normal break-words text-sm leading-normal font-medium text-sidebar-foreground group-data-[collapsible=icon]:hidden'>
            {item.title}
          </span>
          {item.badge && <NavBadge>{item.badge}</NavBadge>}
        </Link>
      </SidebarMenuButton>
    </SidebarMenuItem>
  )
}

function SidebarMenuCollapsible({
  item,
  href,
}: {
  item: NavCollapsible
  href: string
}) {
  const isActive = checkIsActive(href, item)
  const [open, setOpen] = useState(false)
  const isOpen = isActive || open

  return (
    <Collapsible
      asChild
      open={isOpen}
      onOpenChange={setOpen}
      className='group/collapsible'
    >
      <SidebarMenuItem>
        <CollapsibleTrigger asChild>
          <SidebarMenuButton
            tooltip={item.title}
            isActive={isActive}
            className={[
              'h-auto min-h-10 items-center gap-2.5 rounded-xl px-3 py-2 transition-colors duration-150 group-data-[collapsible=icon]:mx-auto group-data-[collapsible=icon]:flex group-data-[collapsible=icon]:size-8! group-data-[collapsible=icon]:min-h-8 group-data-[collapsible=icon]:min-w-8 group-data-[collapsible=icon]:items-center group-data-[collapsible=icon]:justify-center group-data-[collapsible=icon]:gap-0 group-data-[collapsible=icon]:p-0!',
              isActive
                ? 'bg-sidebar-accent text-sidebar-accent-foreground hover:bg-sidebar-accent'
                : inactiveNavItemClassName,
            ].join(' ')}
          >
            <NavIcon icon={item.icon} active={isActive} />
            <span className='min-w-0 flex-1 whitespace-normal break-words text-sm leading-normal font-medium text-sidebar-foreground group-data-[collapsible=icon]:hidden'>
              {item.title}
            </span>
            {item.badge && <NavBadge>{item.badge}</NavBadge>}
            <ChevronRight className='ms-auto mt-1 size-4 shrink-0 text-muted-foreground/70 transition-transform duration-200 group-data-[state=open]/collapsible:rotate-90 rtl:rotate-180' />
          </SidebarMenuButton>
        </CollapsibleTrigger>
        <CollapsibleContent className='CollapsibleContent'>
          <SidebarMenuSub className='ms-5 mt-1 gap-1 border-sidebar-border/80 py-1 ps-3'>
            {item.items.map((subItem) => (
              <SidebarSubItem
                key={subItem.url ?? subItem.title}
                item={subItem}
                href={href}
              />
            ))}
          </SidebarMenuSub>
        </CollapsibleContent>
      </SidebarMenuItem>
    </Collapsible>
  )
}

function SidebarSubItem({ item, href }: { item: NavItem; href: string }) {
  const { setOpenMobile } = useSidebar()
  const [open, setOpen] = useState(false)

  if (item.items) {
    const isActive = checkIsActive(href, item)
    return (
      <Collapsible
        asChild
        open={isActive || open}
        onOpenChange={setOpen}
        className='group/sub-collapsible'
      >
        <SidebarMenuSubItem>
          <CollapsibleTrigger asChild>
            <SidebarMenuSubButton
              isActive={isActive}
              className={[
                'h-auto min-h-9 items-center gap-2 rounded-lg px-2.5 py-1.5',
                isActive
                  ? 'bg-sidebar-accent/70 text-sidebar-accent-foreground'
                  : inactiveNavItemClassName,
              ].join(' ')}
            >
              <NavIcon icon={item.icon} size='sm' active={isActive} />
              <span className='min-w-0 flex-1 whitespace-normal break-words text-sm leading-normal font-medium'>
                {item.title}
              </span>
              {item.badge && <NavBadge>{item.badge}</NavBadge>}
              <ChevronRight className='ms-auto mt-1 size-3.5 shrink-0 text-muted-foreground/70 transition-transform group-data-[state=open]/sub-collapsible:rotate-90' />
            </SidebarMenuSubButton>
          </CollapsibleTrigger>
          <CollapsibleContent>
            <SidebarMenuSub className='ms-3 mt-1 gap-1 border-sidebar-border/70 py-1 ps-2'>
              {item.items.map((child) => (
                <SidebarSubItem
                  key={child.url ?? child.title}
                  item={child}
                  href={href}
                />
              ))}
            </SidebarMenuSub>
          </CollapsibleContent>
        </SidebarMenuSubItem>
      </Collapsible>
    )
  }

  const isDisabled = item.disabled || !item.url
  const isActive = !isDisabled && isPathActive(href, item.url)
  const disabledReason =
    item.disabledReason ?? 'This page is not available yet.'

  return (
    <SidebarMenuSubItem>
      <SidebarMenuSubButton
        asChild={!isDisabled}
        isActive={isActive}
        aria-disabled={isDisabled || undefined}
        className={[
          'h-auto min-h-9 items-center gap-2 rounded-lg px-2.5 py-1.5',
          isDisabled
            ? 'cursor-not-allowed opacity-60'
            : isActive
              ? 'bg-sidebar-accent/70 text-sidebar-accent-foreground'
              : inactiveNavItemClassName,
        ].join(' ')}
      >
        {isDisabled ? (
          <button
            type='button'
            disabled
            title={disabledReason}
            aria-label={`${item.title}. ${disabledReason}`}
          >
            <NavIcon icon={item.icon} size='sm' />
            <span className='min-w-0 flex-1 whitespace-normal break-words text-sm leading-normal font-medium'>
              {item.title}
            </span>
          </button>
        ) : (
          <Link to={item.url!} onClick={() => setOpenMobile(false)}>
            <NavIcon icon={item.icon} size='sm' active={isActive} />
            <span className='min-w-0 flex-1 whitespace-normal break-words text-sm leading-normal font-medium text-sidebar-foreground'>
              {item.title}
            </span>
            {item.badge && <NavBadge>{item.badge}</NavBadge>}
          </Link>
        )}
      </SidebarMenuSubButton>
    </SidebarMenuSubItem>
  )
}

function SidebarMenuCollapsedDropdown({
  item,
  href,
}: {
  item: NavCollapsible
  href: string
}) {
  const isActive = checkIsActive(href, item)

  return (
    <SidebarMenuItem>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <SidebarMenuButton
            tooltip={item.title}
            isActive={isActive}
            className={[
              'h-auto min-h-10 items-center gap-2.5 rounded-xl px-3 py-2 transition-colors duration-150 group-data-[collapsible=icon]:mx-auto group-data-[collapsible=icon]:flex group-data-[collapsible=icon]:size-8! group-data-[collapsible=icon]:min-h-8 group-data-[collapsible=icon]:min-w-8 group-data-[collapsible=icon]:items-center group-data-[collapsible=icon]:justify-center group-data-[collapsible=icon]:gap-0 group-data-[collapsible=icon]:p-0!',
              isActive
                ? 'bg-sidebar-accent text-sidebar-accent-foreground hover:bg-sidebar-accent'
                : inactiveNavItemClassName,
            ].join(' ')}
          >
            <NavIcon icon={item.icon} active={isActive} />
            <span className='min-w-0 flex-1 whitespace-normal break-words text-sm leading-normal font-medium text-sidebar-foreground'>
              {item.title}
            </span>
            {item.badge && <NavBadge>{item.badge}</NavBadge>}
            <ChevronRight className='ms-auto size-4 text-muted-foreground/70 group-data-[collapsible=icon]:hidden' />
          </SidebarMenuButton>
        </DropdownMenuTrigger>
        <DropdownMenuContent
          side='right'
          align='start'
          sideOffset={8}
          className='min-w-56 rounded-xl p-1.5 shadow-lg'
        >
          <DropdownMenuLabel className='px-2 py-1.5 text-[11px] font-semibold tracking-[0.08em] text-muted-foreground uppercase'>
            {item.title}
          </DropdownMenuLabel>
          <DropdownMenuSeparator />
          {flattenNavItems(item.items).map((entry) => {
            const active = isPathActive(href, entry.url)
            return (
              <DropdownMenuItem
                key={entry.url}
                asChild
                className={
                  active
                    ? 'rounded-lg bg-sidebar-accent text-sidebar-accent-foreground'
                    : 'rounded-lg text-sidebar-foreground hover:bg-sidebar-accent hover:text-sidebar-accent-foreground'
                }
              >
                <Link to={entry.url!} className='gap-2.5'>
                  <NavIcon icon={entry.icon} size='sm' active={active} />
                  <span className='max-w-64 whitespace-normal break-words text-sm leading-normal font-medium'>
                    {entry.breadcrumb}
                  </span>
                </Link>
              </DropdownMenuItem>
            )
          })}
        </DropdownMenuContent>
      </DropdownMenu>
    </SidebarMenuItem>
  )
}

function flattenNavItems(
  items: NavItem[],
  parents: string[] = []
): { url: NavLink['url']; title: string; breadcrumb: string; icon?: ElementType }[] {
  return items.flatMap((item) => {
    if (item.items) return flattenNavItems(item.items, [...parents, item.title])
    if (item.disabled || !item.url) return []
    return [{
      url: item.url,
      title: item.title,
      breadcrumb: [...parents, item.title].join(' / '),
      icon: item.icon,
    }]
  })
}

function isPathActive(href: string, url?: string) {
  if (!url) return false
  const currentPath = href.split(/[?#]/)[0].replace(/\/+$/, '') || '/'
  const targetPath = url.split(/[?#]/)[0].replace(/\/+$/, '') || '/'
  return currentPath === targetPath || currentPath.startsWith(`${targetPath}/`)
}

function checkIsActive(href: string, item: NavItem): boolean {
  if (item.url) return isPathActive(href, item.url)
  return !!item.items?.some((child) => checkIsActive(href, child))
}
