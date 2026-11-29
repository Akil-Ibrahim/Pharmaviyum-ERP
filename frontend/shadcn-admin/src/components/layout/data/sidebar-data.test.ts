import { describe, expect, it } from 'vitest'
import { sidebarData } from './sidebar-data'

describe('Pharmaviyum sidebar navigation', () => {
  const group = (title: string) =>
    sidebarData.navGroups.find((item) => item.title === title)

  const item = (groupTitle: string, itemTitle: string) =>
    group(groupTitle)?.items.find((entry) => entry.title === itemTitle)

  const child = (
    groupTitle: string,
    parentTitle: string,
    childTitle: string
  ) =>
    item(groupTitle, parentTitle)?.items?.find(
      (entry) => entry.title === childTitle
    )

  const itemTitles = (title: string) =>
    group(title)?.items.map((entry) => entry.title)

  it('keeps the approved Operations hierarchy and order', () => {
    expect(itemTitles('Operations')).toEqual([
      'Dashboard',
      'POS',
      'Mortarium AI',
      'Clinical Care',
      'Inventory',
      'Procurement',
      'Pharmacies',
    ])
  })

  it('groups patient and prescription workflows under Clinical Care', () => {
    expect(
      item('Operations', 'Clinical Care')?.items?.map((entry) => entry.title)
    ).toEqual(['Patients', 'Prescriptions'])
  })

  it('keeps Inventory focused on its four agreed capabilities', () => {
    expect(
      item('Operations', 'Inventory')?.items?.map((entry) => entry.title)
    ).toEqual([
      'Drug Catalog',
      'Stock Management',
      'Transfers',
      'Defectura',
    ])
  })

  it('provides a dedicated Defectura route', () => {
    expect(child('Operations', 'Inventory', 'Defectura')).toMatchObject({
      title: 'Defectura',
      url: '/defectura',
    })
  })

  it('keeps Catalog Review and stock sub-capabilities out of the sidebar', () => {
    const inventoryTitles =
      item('Operations', 'Inventory')?.items?.map((entry) => entry.title)

    expect(inventoryTitles).not.toContain('Catalog Review')
    expect(inventoryTitles).not.toContain('Stock Overview')
    expect(inventoryTitles).not.toContain('Batches')
    expect(inventoryTitles).not.toContain('Expiry Management')
  })

  it('groups supplier and order workflows under Procurement', () => {
    expect(
      item('Operations', 'Procurement')?.items?.map((entry) => entry.title)
    ).toEqual(['Suppliers', 'Purchase Orders', 'Receiving'])
  })

  it('keeps Administration and System navigation compact', () => {
    expect(itemTitles('Administration')).toEqual(['Users', 'Settings'])
    expect(itemTitles('System')).toEqual(['Background Tasks'])
    expect(sidebarData.navGroups.map((entry) => entry.title)).toEqual([
      'Operations',
      'Administration',
      'System',
    ])
  })

  it('nests Developer Overview and QA under Settings > Admin for developers', () => {
    const settings = item('Administration', 'Settings')
    const developerAdmin = settings?.items?.find(
      (entry) => entry.title === 'Admin for developers'
    )
    expect(settings?.items?.map((entry) => entry.title)).toEqual([
      'General Settings',
      'Admin for developers',
    ])
    expect(developerAdmin?.items?.map((entry) => entry.title)).toEqual([
      'Developer Overview',
      'QA',
    ])
    expect(developerAdmin?.items?.find(
      (entry) => entry.title === 'Developer Overview'
    )?.url).toBe('/developer')

    const qa = developerAdmin?.items?.find((entry) => entry.title === 'QA')
    expect(qa?.items?.map((entry) => entry.title)).toEqual([
      'QA Copilot',
      'Agentic Testing',
      'QA Intelligence',
      'Test Runs & Evidence',
      'System & Agent Logs',
    ])
    expect(qa?.items?.map((entry) => entry.url)).toEqual([
      '/developer/qa-copilot',
      '/developer/agentic-testing',
      '/developer/qa-intelligence',
      '/developer/test-runs',
      '/developer/agent-logs',
    ])
  })

  it('gives every nested sidebar destination a route and keeps every item enabled', () => {
    const visit = (entries: typeof sidebarData.navGroups[number]['items']) => {
      for (const entry of entries) {
        if (entry.items) {
          visit(entry.items)
        } else {
          expect(entry.url, entry.title).toBeTruthy()
          expect(entry.disabled, entry.title).not.toBe(true)
        }
      }
    }

    for (const navGroup of sidebarData.navGroups) visit(navGroup.items)
  })

  it('preserves complete sidebar labels without ellipsis characters', () => {
    const visit = (entries: typeof sidebarData.navGroups[number]['items']) => {
      for (const entry of entries) {
        expect(entry.title).not.toMatch(/[.…]{3}|…/)
        if (entry.items) visit(entry.items)
      }
    }

    for (const navGroup of sidebarData.navGroups) visit(navGroup.items)
  })

  it('keeps Dashboard and POS as the first two Operations destinations', () => {
    expect(item('Operations', 'Dashboard')?.url).toBe('/')
    expect(item('Operations', 'POS')?.url).toBe('/pos')
  })
})
