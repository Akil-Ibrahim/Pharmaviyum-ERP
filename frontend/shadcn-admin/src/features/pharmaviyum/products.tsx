import { useEffect, useMemo, useState } from 'react'
import {
  type ColumnDef,
  type SortingState,
  type VisibilityState,
  flexRender,
  getCoreRowModel,
  getFilteredRowModel,
  getPaginationRowModel,
  getSortedRowModel,
  useReactTable,
} from '@tanstack/react-table'
import { RefreshCw } from 'lucide-react'
import { DataTableColumnHeader } from '@/components/data-table/column-header'
import {
  DataTablePagination,
  DataTableToolbar,
} from '@/components/data-table'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import { apiFetch } from '@/lib/api-client'

type Product = {
  id: number
  name: string
  sku: string
  description: string | null
  dosage_strength: string | null
  dosage_form: string | null
  units_per_pack: number
  manufacturer: string | null
  inn_name: string | null
  gtin: string | null
  barcode: string | null
  regulatory_id: string | null
  medicinal_product_id: number | null
  is_active: boolean
}

const SEARCH_MIN_LENGTH = 2
const SEARCH_LIMIT = 100

const columns: ColumnDef<Product>[] = [
  {
    id: 'product',
    accessorFn: (product) => `${product.name} ${product.sku}`,
    header: ({ column }) => (
      <DataTableColumnHeader column={column} title='Product' />
    ),
    cell: ({ row }) => (
      <div className='min-w-44'>
        <div className='font-medium'>{row.original.name}</div>
        <div className='text-xs text-muted-foreground'>
          SKU: {row.original.sku}
        </div>
      </div>
    ),
  },
  {
    accessorKey: 'inn_name',
    header: ({ column }) => (
      <DataTableColumnHeader column={column} title='Active ingredient' />
    ),
    cell: ({ row }) => row.original.inn_name || '—',
  },
  {
    accessorKey: 'dosage_strength',
    header: ({ column }) => (
      <DataTableColumnHeader column={column} title='Strength' />
    ),
    cell: ({ row }) => row.original.dosage_strength || '—',
  },
  {
    accessorKey: 'dosage_form',
    header: ({ column }) => (
      <DataTableColumnHeader column={column} title='Dosage form' />
    ),
    cell: ({ row }) => row.original.dosage_form || '—',
  },
  {
    accessorKey: 'units_per_pack',
    header: ({ column }) => (
      <DataTableColumnHeader column={column} title='Units / pack' />
    ),
    cell: ({ row }) => (
      <span className='tabular-nums'>{row.original.units_per_pack}</span>
    ),
  },
  {
    accessorKey: 'manufacturer',
    header: ({ column }) => (
      <DataTableColumnHeader column={column} title='Manufacturer' />
    ),
    cell: ({ row }) => row.original.manufacturer || '—',
  },
  {
    id: 'identifiers',
    accessorFn: (product) =>
      [product.barcode, product.gtin, product.regulatory_id]
        .filter(Boolean)
        .join(' '),
    header: 'Identifiers',
    enableHiding: true,
    cell: ({ row }) => (
      <div className='min-w-32'>
        <div>{row.original.barcode || row.original.gtin || '—'}</div>
        {row.original.regulatory_id && (
          <div className='text-xs text-muted-foreground'>
            {row.original.regulatory_id}
          </div>
        )}
      </div>
    ),
  },
  {
    id: 'catalog_link',
    accessorFn: (product) => product.medicinal_product_id ?? 0,
    header: 'Catalog link',
    cell: ({ row }) => (
      <Badge variant='outline'>
        {row.original.medicinal_product_id ? 'Linked' : 'Local product'}
      </Badge>
    ),
  },
]


function searchableFields(product: Product) {
  return [
    product.name,
    product.sku,
    product.description ?? '',
    product.dosage_strength ?? '',
    product.dosage_form ?? '',
    String(product.units_per_pack),
    product.manufacturer ?? '',
    product.inn_name ?? '',
    product.gtin ?? '',
    product.barcode ?? '',
    product.regulatory_id ?? '',
  ]
}

export function Products() {
  const [products, setProducts] = useState<Product[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [query, setQuery] = useState('')
  const [sorting, setSorting] = useState<SortingState>([])
  const [columnVisibility, setColumnVisibility] = useState<VisibilityState>({})
  const [refreshVersion, setRefreshVersion] = useState(0)
  const [loadedQuery, setLoadedQuery] = useState<string | null>(null)
  const normalizedQuery = query.trim()

  useEffect(() => {
    const controller = new AbortController()
    const search = normalizedQuery.length >= SEARCH_MIN_LENGTH
    const path = search
      ? `/api/v1/products/search?q=${encodeURIComponent(normalizedQuery)}&limit=${SEARCH_LIMIT}`
      : '/api/v1/products/?limit=50'

    const timer = window.setTimeout(
      () => {
        setLoading(true)
        setError(null)
        apiFetch<Product[]>(path, { signal: controller.signal })
          .then((result) => {
            setProducts(result)
            setLoadedQuery(normalizedQuery)
          })
          .catch((err: unknown) => {
            if (controller.signal.aborted) return
            setError(
              err instanceof Error
                ? err.message
                : 'Unable to load the product catalog'
            )
          })
          .finally(() => {
            if (!controller.signal.aborted) setLoading(false)
          })
      },
      search ? 250 : 0
    )

    return () => {
      window.clearTimeout(timer)
      controller.abort()
    }
  }, [normalizedQuery, refreshVersion])

  const displayedProducts = useMemo(() => {
    if (loadedQuery !== normalizedQuery) return []
    if (normalizedQuery.length !== 1) return products
    const term = normalizedQuery.toLowerCase()
    return products.filter((product) =>
      searchableFields(product).some((value) =>
        value.toLowerCase().includes(term)
      )
    )
  }, [loadedQuery, normalizedQuery, products])

  const table = useReactTable({
    data: displayedProducts,
    columns,
    state: {
      sorting,
      columnVisibility,
      globalFilter: normalizedQuery,
    },
    onSortingChange: setSorting,
    onColumnVisibilityChange: setColumnVisibility,
    onGlobalFilterChange: (updater) => {
      setQuery((current) =>
        typeof updater === 'function' ? updater(current) : updater
      )
    },
    globalFilterFn: (row, _columnId, filterValue) => {
      const term = String(filterValue).trim().toLowerCase()
      if (term.length < SEARCH_MIN_LENGTH) return true
      return searchableFields(row.original).some((value) =>
        value.toLowerCase().includes(term)
      )
    },
    getCoreRowModel: getCoreRowModel(),
    getFilteredRowModel: getFilteredRowModel(),
    getPaginationRowModel: getPaginationRowModel(),
    getSortedRowModel: getSortedRowModel(),
    initialState: { pagination: { pageSize: 20 } },
  })

  const refresh = () => setRefreshVersion((version) => version + 1)

  return (
    <div className='pharmacy-data-page pharmacy-products-page space-y-6 p-6'>
      <div className='flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between'>
        <div>
          <h1 className='text-2xl font-bold tracking-tight'>Products</h1>
          <p className='text-muted-foreground'>
            Search sellable pharmacy products by medicine name, active ingredient,
            strength, dosage form, manufacturer, barcode, or regulatory identifier.
          </p>
        </div>
        <Button variant='outline' size='sm' onClick={refresh} disabled={loading}>
          <RefreshCw className='mr-2 size-4' aria-hidden='true' />
          Refresh
        </Button>
      </div>

      <Card>
        <CardHeader>
          <div className='flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between'>
            <CardTitle>Product catalog</CardTitle>
            <span className='text-sm text-muted-foreground' aria-live='polite'>
              {loading || loadedQuery !== normalizedQuery
                ? 'Loading products...'
                : normalizedQuery.length >= SEARCH_MIN_LENGTH
                ? `${table.getFilteredRowModel().rows.length} results shown (maximum ${SEARCH_LIMIT} per search)`
                : `${table.getFilteredRowModel().rows.length} products shown`}
            </span>
          </div>
        </CardHeader>
        <CardContent className='space-y-3'>
          <DataTableToolbar
            table={table}
            searchPlaceholder='Search medicines, ingredients, strength, barcode...'
            searchInputValue={query}
            onSearchInputChange={setQuery}
          />

          {normalizedQuery.length === 1 && (
            <p className='text-sm text-muted-foreground'>
              Enter at least {SEARCH_MIN_LENGTH} characters to search the full
              sellable product catalog.
            </p>
          )}

          {error && (
            <p role='alert' className='text-sm text-destructive'>
              {error}
            </p>
          )}
          {!loading && !error && table.getFilteredRowModel().rows.length === 0 && (
            <p className='py-8 text-center text-sm text-muted-foreground'>
              No sellable products match this search.
            </p>
          )}
          {table.getFilteredRowModel().rows.length > 0 && (
            <div className='overflow-x-auto rounded-md border'>
              <Table className='min-w-[64rem]'>
                <caption className='sr-only'>
                  Sellable pharmacy products and medication identifiers
                </caption>
                <TableHeader>
                  {table.getHeaderGroups().map((headerGroup) => (
                    <TableRow key={headerGroup.id}>
                      {headerGroup.headers.map((header) => (
                        <TableHead key={header.id}>
                          {header.isPlaceholder
                            ? null
                            : flexRender(
                                header.column.columnDef.header,
                                header.getContext()
                              )}
                        </TableHead>
                      ))}
                    </TableRow>
                  ))}
                </TableHeader>
                <TableBody>
                  {table.getRowModel().rows.map((row) => (
                    <TableRow key={row.original.id}>
                      {row.getVisibleCells().map((cell) => (
                        <TableCell key={cell.id}>
                          {flexRender(
                            cell.column.columnDef.cell,
                            cell.getContext()
                          )}
                        </TableCell>
                      ))}
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
          <DataTablePagination table={table} />
          <p className='text-xs text-muted-foreground'>
            Search results are supplied by the pharmacy catalog API. This page
            does not represent inventory availability, batch eligibility, or
            dispensing stock.
          </p>
        </CardContent>
      </Card>
    </div>
  )
}