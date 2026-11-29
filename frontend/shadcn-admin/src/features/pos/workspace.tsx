import { useEffect, useMemo, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import {
  AlertCircle,
  Barcode,
  Check,
  CirclePlus,
  CreditCard,
  Globe,
  Minus,
  Package,
  Plus,
  Search,
  ShoppingCart,
  Trash2,
  Wallet,
  X,
} from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { apiFetch } from '@/lib/api-client'

type Pharmacy = { id: number; name: string; code?: string }
type Product = {
  id: number
  name: string
  sku: string
  dosage_strength: string | null
  dosage_form: string | null
  units_per_pack: number
  manufacturer: string | null
  inn_name: string | null
  gtin: string | null
  barcode: string | null
  price: number
  stock: number
}
type Lot = {
  inventory_id: number
  lot_number: string | null
  expiry_date: string | null
  available_quantity: number
  expiry_date_missing: boolean
}
type CartLine = { product: Product; quantity: number; lots: Lot[] }
type Sale = {
  id: number
  receipt_number: string
  status: string
  subtotal: string | number
  total: string | number
  cash_change: string | number
  items: Array<{ product_name: string; quantity: number; line_total: string | number }>
}

const amount = (value: number) =>
  new Intl.NumberFormat(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(value)
const expiry = (value: string | null) => {
  if (!value) return 'Expiry not recorded'
  const date = new Date(value)
  return Number.isNaN(date.getTime()) ? 'Expiry not recorded' : date.toLocaleDateString()
}

export function PosWorkspace() {
  const queryClient = useQueryClient()
  const [pharmacyId, setPharmacyId] = useState('')
  const [search, setSearch] = useState('')
  const [debouncedSearch, setDebouncedSearch] = useState('')
  const [category, setCategory] = useState('All')
  const [cart, setCart] = useState<CartLine[]>([])
  const [cashReceived, setCashReceived] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [completedSale, setCompletedSale] = useState<Sale | null>(null)

  const pharmacies = useQuery({
    queryKey: ['pos', 'pharmacies'],
    queryFn: () => apiFetch<Pharmacy[]>('/api/v1/pharmacies'),
    staleTime: 60_000,
  })
  const activePharmacyId = pharmacyId || String(pharmacies.data?.[0]?.id ?? '')

  useEffect(() => {
    const timeout = window.setTimeout(() => {
      setDebouncedSearch(search.trim())
    }, 250)
    return () => window.clearTimeout(timeout)
  }, [search])

  const productsQuery = useQuery({
    queryKey: ['pos', 'products', activePharmacyId, debouncedSearch],
    queryFn: () =>
      apiFetch<Product[]>(
        `/api/v1/pos/products/search?q=${encodeURIComponent(debouncedSearch)}&pharmacy_id=${activePharmacyId}&limit=60`
      ),
    enabled: Boolean(activePharmacyId),
    staleTime: 20_000,
  })
  const checkout = useMutation({
    mutationFn: (payload: {
      pharmacy_id: number
      idempotency_key: string
      items: Array<{ product_id: number; quantity: number }>
      discount_total: number
      payment_method: 'cash'
      cash_received: number
    }) =>
      apiFetch<Sale>('/api/v1/pos/checkout', {
        method: 'POST',
        body: JSON.stringify(payload),
      }),
    onSuccess: async (sale) => {
      setCompletedSale(sale)
      setCart([])
      setCashReceived('')
      setError(null)
      await queryClient.invalidateQueries({ queryKey: ['pos', 'products'] })
      await queryClient.invalidateQueries({ queryKey: ['dashboard'] })
    },
    onError: (cause: Error) => setError(cause.message),
  })

  const products = productsQuery.data ?? []
  const categories = useMemo(
    () => ['All', ...Array.from(new Set(products.map((item) => item.dosage_form?.trim()).filter((item): item is string => Boolean(item))).values()).sort()],
    [products]
  )
  const visibleProducts = category === 'All' ? products : products.filter((item) => item.dosage_form?.trim() === category)
  const subtotal = cart.reduce((sum, line) => sum + line.product.price * line.quantity, 0)
  const received = Number(cashReceived)
  const change = Math.max(0, received - subtotal)
  const count = cart.reduce((sum, line) => sum + line.quantity, 0)
  const selectedPharmacy = pharmacies.data?.find((item) => String(item.id) === activePharmacyId)

  const addProduct = async (product: Product) => {
    if (!activePharmacyId || product.stock < 1) return
    setError(null)
    setCompletedSale(null)
    const current = cart.find((line) => line.product.id === product.id)
    if (current) {
      setCart((lines) => lines.map((line) => line.product.id === product.id
        ? { ...line, quantity: Math.min(line.quantity + 1, product.stock) }
        : line))
      return
    }
    try {
      const lots = await apiFetch<Lot[]>(
        `/api/v1/pos/products/${product.id}/lots?pharmacy_id=${activePharmacyId}`
      )
      setCart((lines) => lines.some((line) => line.product.id === product.id)
        ? lines
        : [...lines, { product, quantity: 1, lots }])
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Unable to load medicine lot details.')
    }
  }

  const setQuantity = (productId: number, quantity: number) => {
    setCart((lines) => lines.flatMap((line) => {
      if (line.product.id !== productId) return [line]
      if (quantity < 1) return []
      return [{ ...line, quantity: Math.min(quantity, line.product.stock) }]
    }))
  }

  const newSale = () => {
    setCart([])
    setSearch('')
    setCategory('All')
    setCashReceived('')
    setError(null)
    setCompletedSale(null)
    document.getElementById('pos-medicine-search')?.focus()
  }

  const confirmCash = () => {
    if (!activePharmacyId || !cart.length || received < subtotal || checkout.isPending) return
    setError(null)
    checkout.mutate({
      pharmacy_id: Number(activePharmacyId),
      idempotency_key: crypto.randomUUID(),
      items: cart.map((line) => ({ product_id: line.product.id, quantity: line.quantity })),
      discount_total: 0,
      payment_method: 'cash',
      cash_received: Number(received.toFixed(2)),
    })
  }

  return (
    <main className='pharmacy-pos-page min-h-[calc(100svh-4rem)] space-y-5 p-4 sm:p-6'>
      <header className='flex flex-wrap items-center justify-between gap-4 border-b pb-5'>
        <div className='flex min-w-0 items-center gap-3'>
          <span className='flex size-11 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary'>
            <Package className='size-5' />
          </span>
          <div className='min-w-0'>
            <p className='text-xs font-medium uppercase tracking-[0.14em] text-muted-foreground'>Pharmaviyum · Counter</p>
            <h1 className='text-2xl font-semibold tracking-tight'>Point of sale</h1>
          </div>
        </div>
        <div className='flex items-center gap-2'>
          {pharmacies.data && pharmacies.data.length > 1 && (
            <select
              aria-label='Select pharmacy'
              value={activePharmacyId}
              onChange={(event) => { setPharmacyId(event.target.value); setCart([]); setCompletedSale(null) }}
              className='h-9 max-w-48 rounded-md border bg-background px-3 text-sm'
            >
              {pharmacies.data.map((pharmacy) => <option key={pharmacy.id} value={pharmacy.id}>{pharmacy.name}</option>)}
            </select>
          )}
          <Button variant='outline' onClick={newSale}><CirclePlus className='size-4' /> Open sale</Button>
        </div>
      </header>

      {(pharmacies.isError || productsQuery.isError || error) && (
        <div role='alert' className='flex items-center gap-2 rounded-lg border border-destructive/30 bg-destructive/5 p-3 text-sm text-destructive'>
          <AlertCircle className='size-4 shrink-0' />
          {error ?? (pharmacies.error instanceof Error ? pharmacies.error.message : productsQuery.error instanceof Error ? productsQuery.error.message : 'Unable to load POS data.')}
        </div>
      )}
      {!pharmacies.isPending && !pharmacies.isError && pharmacies.data?.length === 0 && (
        <div role='alert' className='rounded-xl border border-dashed p-8 text-center'>
          <Package className='mx-auto size-8 text-muted-foreground' />
          <h2 className='mt-3 font-semibold'>No pharmacy access</h2>
          <p className='mt-1 text-sm text-muted-foreground'>Ask an administrator to configure your pharmacy membership.</p>
        </div>
      )}

      {pharmacies.data && pharmacies.data.length > 0 && (
        <div className='grid items-start gap-5 xl:grid-cols-[minmax(0,1fr)_380px]'>
          <section className='min-w-0 space-y-4'>
            <div className='flex flex-wrap items-center justify-between gap-3'>
              <div>
                <h2 className='text-base font-semibold'>Medicine catalogue</h2>
                <p className='text-xs text-muted-foreground'>{selectedPharmacy?.name ?? 'Selected pharmacy'} · live sellable stock</p>
              </div>
              <Badge variant='outline' className='gap-1.5'><span className='size-1.5 rounded-full bg-emerald-500' /> Inventory connected</Badge>
            </div>

            <div className='relative'>
              <Search className='absolute left-4 top-1/2 size-5 -translate-y-1/2 text-muted-foreground' aria-hidden='true' />
              <Input
                id='pos-medicine-search'
                value={search}
                onChange={(event) => { setSearch(event.target.value); setCategory('All') }}
                placeholder='Search medicine, active ingredient, strength or barcode'
                aria-label='Search pharmacy medicines'
                className='h-12 rounded-xl pl-12 pr-12 text-base shadow-none'
              />
              {search
                ? <button type='button' onClick={() => setSearch('')} aria-label='Clear medicine search' className='absolute right-4 top-1/2 -translate-y-1/2 text-muted-foreground'><X className='size-4' /></button>
                : <Barcode className='absolute right-4 top-1/2 size-5 -translate-y-1/2 text-muted-foreground' aria-hidden='true' />}
            </div>

            <div className='flex flex-wrap items-center gap-2' aria-label='Filter by dosage form'>
              {categories.map((item) => (
                <button
                  key={item}
                  type='button'
                  onClick={() => setCategory(item)}
                  aria-pressed={category === item}
                  className={`rounded-full border px-3.5 py-1.5 text-xs font-medium transition-colors ${category === item ? 'border-primary bg-primary text-primary-foreground' : 'bg-background text-muted-foreground hover:bg-muted hover:text-foreground'}`}
                >{item === 'All' ? 'All medicines' : item}</button>
              ))}
            </div>

            <div className='flex items-center justify-between border-b pb-2 text-xs text-muted-foreground'>
              <span>{productsQuery.isPending ? 'Loading catalogue…' : `${visibleProducts.length} medicines`}</span>
              <span>Search by name, INN, manufacturer or barcode</span>
            </div>

            {productsQuery.isPending ? (
              <div className='grid gap-3 sm:grid-cols-2 2xl:grid-cols-3'>
                {Array.from({ length: 6 }).map((_, index) => <div key={index} className='h-40 animate-pulse rounded-xl bg-muted' />)}
              </div>
            ) : visibleProducts.length === 0 ? (
              <div className='flex min-h-64 flex-col items-center justify-center rounded-xl border border-dashed px-5 text-center'>
                <Search className='size-6 text-muted-foreground' />
                <p className='mt-3 text-sm font-medium'>{search ? 'No medicines found' : 'No sellable medicines yet'}</p>
                <p className='mt-1 max-w-sm text-xs text-muted-foreground'>{search ? 'Try another name, active ingredient or barcode.' : 'Products with available pharmacy stock will appear here.'}</p>
              </div>
            ) : (
              <div className='grid gap-3 sm:grid-cols-2 2xl:grid-cols-3'>
                {visibleProducts.map((product) => {
                  const inCart = cart.find((line) => line.product.id === product.id)
                  const unavailable = product.stock < 1
                  return (
                    <Card key={product.id} className='group flex min-w-0 flex-col rounded-xl p-4 shadow-none transition-colors hover:border-primary/40 hover:bg-muted/20'>
                      <div className='flex items-start justify-between gap-2'>
                        <span className='flex size-9 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary'><Package className='size-4' /></span>
                        <Badge variant={unavailable ? 'destructive' : 'secondary'}>{unavailable ? 'Out of stock' : `${product.stock} in stock`}</Badge>
                      </div>
                      <h3 className='mt-3 line-clamp-2 text-sm font-semibold leading-5'>{product.name}</h3>
                      <p className='mt-1 min-h-4 text-xs text-muted-foreground'>{[product.dosage_strength, product.dosage_form].filter(Boolean).join(' · ') || product.inn_name || 'Medicine'}</p>
                      <p className='mt-1 truncate text-xs text-muted-foreground'>{product.manufacturer || product.inn_name || `SKU ${product.sku}`}</p>
                      <div className='mt-auto flex items-end justify-between gap-2 pt-4'>
                        <div><p className='text-[11px] text-muted-foreground'>Unit price</p><p className='text-base font-semibold tabular-nums'>{amount(product.price)}</p></div>
                        <Button size='sm' onClick={() => void addProduct(product)} disabled={unavailable || Boolean(inCart && inCart.quantity >= product.stock)}>
                          <Plus className='size-4' /> {inCart ? 'Add one' : 'Add to sale'}
                        </Button>
                      </div>
                    </Card>
                  )
                })}
              </div>
            )}
          </section>

          <aside className='min-w-0 xl:sticky xl:top-4'>
            <Card className='overflow-hidden rounded-xl shadow-none'>
              <div className='flex items-center justify-between border-b px-4 py-4'>
                <div>
                  <div className='flex items-center gap-2'><ShoppingCart className='size-4 text-primary' /><h2 className='font-semibold'>Current sale</h2><Badge variant='secondary'>{count}</Badge></div>
                  <p className='mt-1 text-xs text-muted-foreground'>Review items before payment</p>
                </div>
                <Button variant='ghost' size='icon' aria-label='Clear current sale' onClick={() => { setCart([]); setError(null) }} disabled={!cart.length}><Trash2 className='size-4' /></Button>
              </div>

              {completedSale ? (
                <div className='flex flex-col items-center p-6 text-center'>
                  <span className='flex size-14 items-center justify-center rounded-full bg-emerald-500/10 text-emerald-600'><Check className='size-7' /></span>
                  <h3 className='mt-4 text-lg font-semibold'>Sale completed</h3>
                  <p className='mt-1 text-sm text-muted-foreground'>Receipt {completedSale.receipt_number}</p>
                  <p className='mt-4 text-2xl font-semibold tabular-nums'>{amount(Number(completedSale.total))}</p>
                  <div className='mt-5 w-full rounded-lg border p-3 text-left text-sm'>
                    {completedSale.items.map((item, index) => <div key={index} className='flex justify-between gap-3 py-1'><span>{item.product_name} × {item.quantity}</span><span className='tabular-nums'>{amount(Number(item.line_total))}</span></div>)}
                    <div className='mt-2 flex justify-between border-t pt-2 font-semibold'><span>Change</span><span>{amount(Number(completedSale.cash_change))}</span></div>
                  </div>
                  <Button className='mt-6 w-full' onClick={newSale}><CirclePlus className='size-4' /> Start new sale</Button>
                </div>
              ) : cart.length === 0 ? (
                <div className='flex min-h-72 flex-col items-center justify-center px-6 py-10 text-center'>
                  <span className='flex size-12 items-center justify-center rounded-2xl bg-muted text-muted-foreground'><ShoppingCart className='size-5' /></span>
                  <h3 className='mt-4 text-sm font-semibold'>Your sale is empty</h3>
                  <p className='mt-1 max-w-xs text-xs leading-5 text-muted-foreground'>Choose medicines from the catalogue. Items, quantities and lot details will appear here.</p>
                </div>
              ) : (
                <>
                  <div className='max-h-[42vh] space-y-3 overflow-y-auto p-4'>
                    {cart.map((line) => {
                      const lot = line.lots.find((item) => item.available_quantity > 0)
                      return (
                        <div key={line.product.id} className='border-b pb-3 last:border-0'>
                          <div className='flex items-start justify-between gap-3'>
                            <div className='min-w-0'>
                              <p className='text-sm font-medium leading-5'>{line.product.name}</p>
                              <p className='mt-0.5 text-xs text-muted-foreground'>{[line.product.dosage_strength, line.product.dosage_form].filter(Boolean).join(' · ') || line.product.sku}</p>
                              <p className='mt-1 text-[11px] text-muted-foreground'>{lot ? `Lot ${lot.lot_number || '—'} · Exp. ${expiry(lot.expiry_date)}` : 'Lot details unavailable'}</p>
                            </div>
                            <p className='shrink-0 text-sm font-semibold tabular-nums'>{amount(line.product.price * line.quantity)}</p>
                          </div>
                          <div className='mt-2 flex items-center justify-between'>
                            <span className='text-xs text-muted-foreground'>{amount(line.product.price)} / unit</span>
                            <div className='flex items-center gap-1'>
                              <Button variant='outline' size='icon' className='size-7' aria-label={`Decrease ${line.product.name} quantity`} onClick={() => setQuantity(line.product.id, line.quantity - 1)}><Minus className='size-3' /></Button>
                              <span className='w-8 text-center text-sm font-medium tabular-nums'>{line.quantity}</span>
                              <Button variant='outline' size='icon' className='size-7' aria-label={`Increase ${line.product.name} quantity`} disabled={line.quantity >= line.product.stock} onClick={() => setQuantity(line.product.id, line.quantity + 1)}><Plus className='size-3' /></Button>
                              <Button variant='ghost' size='icon' className='size-7 text-muted-foreground hover:text-destructive' aria-label={`Remove ${line.product.name}`} onClick={() => setQuantity(line.product.id, 0)}><X className='size-3' /></Button>
                            </div>
                          </div>
                        </div>
                      )
                    })}
                  </div>
                  <div className='space-y-3 border-t bg-muted/15 p-4'>
                    <div className='space-y-1.5 text-sm'>
                      <div className='flex justify-between text-muted-foreground'><span>Subtotal</span><span className='tabular-nums'>{amount(subtotal)}</span></div>
                      <div className='flex justify-between font-semibold'><span>Total due</span><span className='text-lg tabular-nums'>{amount(subtotal)}</span></div>
                    </div>
                    <div className='grid grid-cols-3 gap-2'>
                      <div className='flex items-center justify-center gap-1.5 rounded-lg border border-primary bg-primary/5 px-2 py-2 text-xs font-medium text-primary'>
                        <Wallet className='size-3.5' /> Cash
                      </div>
                      <div aria-disabled='true' title='Card terminal integration is not configured' className='flex items-center justify-center gap-1.5 rounded-lg border bg-muted/40 px-2 py-2 text-xs text-muted-foreground'>
                        <CreditCard className='size-3.5' /> Card
                      </div>
                      <div aria-disabled='true' title='Online payment integration is not configured' className='flex items-center justify-center gap-1.5 rounded-lg border bg-muted/40 px-2 py-2 text-xs text-muted-foreground'>
                        <Globe className='size-3.5' /> Online
                      </div>
                    </div>
                    <div className='space-y-1.5'>
                      <label htmlFor='pos-cash-received' className='text-xs font-medium'>Cash received</label>
                      <Input id='pos-cash-received' inputMode='decimal' type='number' min='0' step='0.01' value={cashReceived} onChange={(event) => setCashReceived(event.target.value)} placeholder='0.00' />
                    </div>
                    <div className='flex justify-between text-xs'><span className='text-muted-foreground'>Change due</span><span className='font-semibold tabular-nums'>{amount(change)}</span></div>
                    <Button className='h-11 w-full' onClick={confirmCash} disabled={!cart.length || received < subtotal || checkout.isPending}>
                      {checkout.isPending ? 'Processing sale…' : <><Check className='size-4' /> Confirm cash payment</>}
                    </Button>
                    <p className='text-center text-[10px] leading-4 text-muted-foreground'>Stock is deducted and the receipt is issued only after server confirmation.</p>
                  </div>
                </>
              )}
            </Card>
          </aside>
        </div>
      )}
    </main>
  )
}
