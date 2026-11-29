import React from 'react'
import { useNavigate } from '@tanstack/react-router'
import { ArrowRight, Laptop, Moon, Sun } from 'lucide-react'
import { useSearch } from '@/context/search-provider'
import { useTheme } from '@/context/theme-provider'
import {
  CommandDialog,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
  CommandSeparator,
} from '@/components/ui/command'
import { sidebarData } from './layout/data/sidebar-data'
import { type NavItem } from './layout/types'

export function CommandMenu() {
  const navigate = useNavigate()
  const { setTheme } = useTheme()
  const { open, setOpen } = useSearch()

  const runCommand = React.useCallback(
    (command: () => unknown) => {
      setOpen(false)
      command()
    },
    [setOpen]
  )

  return (
    <CommandDialog modal open={open} onOpenChange={setOpen}>
      <CommandInput placeholder='Type a command or search...' />
      <CommandList>
          <CommandEmpty>No results found.</CommandEmpty>
          {sidebarData.navGroups.map((group) => (
            <CommandGroup key={group.title} heading={group.title}>
              {group.items.flatMap((navItem) =>
                flattenCommandItems(
                  navItem,
                  group.title === 'Operations' ? [] : [group.title]
                ).map((entry) => (
                  <CommandItem
                    key={entry.url}
                    value={entry.label.split(' / ').join(' ')}
                    onSelect={() => {
                      runCommand(() => navigate({ to: entry.url }))
                    }}
                  >
                    <div className='flex size-4 items-center justify-center'>
                      <ArrowRight className='size-2 text-muted-foreground/80' />
                    </div>
                    {entry.label}
                  </CommandItem>
                ))
              )}
            </CommandGroup>
          ))}
          <CommandSeparator />
          <CommandGroup heading='Theme'>
            <CommandItem onSelect={() => runCommand(() => setTheme('light'))}>
              <Sun /> <span>Light</span>
            </CommandItem>
            <CommandItem onSelect={() => runCommand(() => setTheme('dark'))}>
              <Moon className='scale-90' />
              <span>Dark</span>
            </CommandItem>
            <CommandItem onSelect={() => runCommand(() => setTheme('system'))}>
              <Laptop />
              <span>System</span>
            </CommandItem>
          </CommandGroup>
      </CommandList>
    </CommandDialog>
  )
}

function flattenCommandItems(
  item: NavItem,
  parents: string[] = []
): { url: string; label: string }[] {
  if (item.disabled) return []
  const path = [...parents, item.title]
  if (item.items) {
    return item.items.flatMap((child) => flattenCommandItems(child, path))
  }
  if (!item.url) return []
  return [
    {
      url: item.url,
      label: path.join(' / '),
    },
  ]
}
