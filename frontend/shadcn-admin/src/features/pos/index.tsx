import { useEffect, useMemo, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import {
  AlertCircle,
  Barcode,
  Check,
  ChevronDown,
  CirclePlus,
  CreditCard,
  Minus,
  Package,
  Plus,
  RefreshCw,
  Search,
  ShoppingBag,
  ShoppingCart,
  Trash2,
  Wallet,
  X,
} from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { apiFetch } from '@/lib/api-client'

type Pharmacy = { id: number; name: string; code?: string }
type POSProduct = {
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
type ProductLot = {
  inventory_id: number
  lot_number: string | null
  expiry_date: string | null
  available_quantity: number
  expiry_date_missing: boolean
}
type CartLine = {
  product: POSProduct
  quantity: number
  lots: ProductLot[]
}
type SaleResponse = {
  id: number
  receipt_number: string
  status: string
  subtotal: string | number
  total: string | number
  cash_change: string | number
  items: Array<{ product_name: string; quantity: number; line_total: string | number }>
}

const money = (value: number) =>
  new Intl.NumberFormat(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(value)
const dateLabel = (value: string | null) => {
  if (!value) return 'Expiry not recorded'
  const date = new Date(value)
  return Number.isNaN(date.getTime()) ? 'Expiry not recorded' : `Exp. ${date.toLocaleDateString()}`
}

export function Pos() {
  const queryClient = useQueryClient()
  const [pharmacyId, setPharmacyId] = useState('')
  const [search, setSearch] = useState('')
  const [debouncedSearch, setDebouncedSearch] = useState('')
  const [activeCategory, setActiveCategory] = useState('All')
  const [cart, setCart] = useState<CartLine[]>([])
  const [cashReceived, setCashReceived] = useState('')
  const [checkoutError, setCheckoutError] = useState<string | null>(null)
  const [completedSale, setCompletedSale] = useState<SaleResponse | null>(null)

  const pharmaciesQuery = useQuery({
    queryKey: ['pos', 'pharmacies'],
    queryFn: () => apiFetch<Pharmacy[]>('/api/v1/pharmacies'),
    staleTime: 60_000,
  })

  useEffect(() => {
    const timer = window.setTimeout(() => setDebouncedSearch(search.trim()), 250)
    return () => window.clearTimeout(timer)
  }, [search])

  const activePharmacyId = pharmacyId || (pharmaciesQuery.data?.[0]?.id ? String(pharmaciesQuery.data[0].id) : '')

  const productsQuery = useQuery({
    queryKey: ['pos', 'products', activePharmacyId, debouncedSearch],
    queryFn: () =>
      apiFetch<POSProduct[]>(
        `/api/v1/pos/products/search?q=${encodeURIComponent(debouncedSearch)}&pharmacy_id=${activePharmacyId}&limit=60`
      ),
    enabled: Boolean(activePharmacyId) && debouncedSearch.length >= 2,
    staleTime: 20_000,
  })

  const checkoutMutation = useMutation({
    mutationFn: (payload: {
      pharmacy_id: number
      idempotency_key: string
      items: Array<{ product_id: number; quantity: number }>
      discount_total: number
      payment_method: 'cash'
      cash_received: number
    }) =>
      apiFetch<SaleResponse>('/api/v1/pos/checkout', {
        method: 'POST',
        body: JSON.stringify(payload),
      }),
    onSuccess: async (sale) => {
      setCompletedSale(sale)
      setCart([])
      setCashReceived('')
      setCheckoutError(null)
      await queryClient.invalidateQueries({ queryKey: ['pos', 'products'] })
      await queryClient.invalidateQueries({ queryKey: ['dashboard'] })
    },
    onError: (error: Error) => setCheckoutError(error.message),
  })

  const products = useMemo(() => productsQuery.data ?? [], [productsQuery.data])
  const categories = useMemo(
    () => ['All', ...Array.from(new Set(products.map((item) => item.dosage_form?.trim()).filter((value): value is string => Boolean(value)))).sort()],
    [products]
  )
  const visibleProducts = activeCategory === 'All'
    ? products
    : products.filter((item) => item.dosage_form?.trim() === activeCategory)

  const subtotal = cart.reduce((sum, line) => sum + line.product.price * line.quantity, 0)
  const received = Number(cashReceived)
  const change = Math.max(0, received - subtotal)
  const cartCount = cart.reduce((sum, line) => sum + line.quantity, 0)
  const selectedPharmacy = pharmaciesQuery.data?.find((item) => String(item.id) === activePharmacyId)

  const addToSale = async (product: POSProduct) => {
    if (!activePharmacyId || product.stock < 1) return
    setCheckoutError(null)
    setCompletedSale(null)
    const existing = cart.find((line) => line.product.id === product.id)
    if (existing) {
      setCart((current) => current.map((line) =>
        line.product.id === product.id
          ? { ...line, quantity: Math.min(line.quantity + 1, product.stock) }
          : line
      ))
      return
    }
    try {
      const lots = await apiFetch<ProductLot[]>(
        `/api/v1/pos/products/${product.id}/lots?pharmacy_id=${activePharmacyId}`
      )
      setCart((current) => [...current, { product, quantity: 1, lots }])
    } catch (error) {
      setCheckoutError(error instanceof Error ? error.message : 'Unable to load medicine lot details.')
    }
  }

  const updateQuantity = (productId: number, next: number) => {
    setCart((current) => current.flatMap((line) => {
      if (line.product.id !== productId) return [line]
      if (next < 1) return []
      return [{ ...line, quantity: Math.min(next, line.product.stock) }]
    }))
  }

  const startNewSale = () => {
    setCart([])
    setSearch('')
    setDebouncedSearch('')
    setActiveCategory('All')
    setCashReceived('')
    setCheckoutError(null)
    setCompletedSale(null)
    document.getElementById('pos-medicine-search')?.focus()
  }

  const completeCashSale = () => {
    if (!activePharmacyId || !cart.length || received < subtotal || checkoutMutation.isPending) return
    setCheckoutError(null)
    checkoutMutation.mutate({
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
      <header className='flex flex-wrap items-center justify-between gap-4 border-b pb-4'>
        <div className='min-w-0'>
          <p className='text-xs font-semibold uppercase tracking-[0.16em] text-muted-foreground'>Counter workspace</p>
          <h1 className='mt-1 text-2xl font-semibold tracking-tight sm:text-3xl'>New sale</h1>
          <p className='mt-1 text-sm text-muted-foreground'>Search medicines, build the basket and review the receipt before payment</p>
        </div>
        <div className='flex items-center gap-2'>
          <div className='hidden items-center gap-2 rounded-lg border bg-card px-3 py-2 sm:flex'>
            <span className='flex size-8 items-center justify-center rounded-lg bg-primary/10 text-primary'><Package className='size-4' /></span>
            <span className='text-sm font-semibold tracking-tight'>Pharmaviyum</span>
          </div>
          <Button variant='outline' onClick={startNewSale}><CirclePlus className='size-4' /> Open sale</Button>
        </div>
      </header>

      {(pharmaciesQuery.isError || productsQuery.isError) && (
        <div role='alert' className='flex items-center gap-2 rounded-lg border border-destructive/30 bg-destructive/5 p-3 text-sm text-destructive'>
          <AlertCircle className='size-4 shrink-0' />
          {pharmaciesQuery.error instanceof Error ? pharmaciesQuery.error.message : productsQuery.error instanceof Error ? productsQuery.error.message : 'Unable to load POS data.'}
        </div>
      )}

      {!pharmaciesQuery.isPending && !pharmaciesQuery.isError && pharmaciesQuery.data?.length === 0 && (
        <div role='alert' className='rounded-xl border border-dashed p-8 text-center'>
          <Package className='mx-auto size-8 text-muted-foreground' />
          <h2 className='mt-3 font-semibold'>No pharmacy access</h2>
          <p className='mt-1 text-sm text-muted-foreground'>Your account is not assigned to an active pharmacy. Ask an administrator to configure pharmacy membership.</p>
        </div>
      )}

      {pharmaciesQuery.data && pharmaciesQuery.data.length > 0 && (
        <div className='grid min-h-[620px] gap-4 xl:grid-cols-[minmax(0,1fr)_390px]'>
          <section className='min-w-0 space-y-4'>
            <div className='flex flex-wrap items-center justify-between gap-3'>
              <div className='flex min-w-0 items-center gap-2 text-sm'>
                <span className='text-muted-foreground'>Location</span>
                <select
                  aria-label='Select pharmacy'
                  value={activePharmacyId}
                  onChange={(event) => { setPharmacyId(event.target.value); setCart([]); setCompletedSale(null) }}
                  className='h-9 max-w-[240px] rounded-md border bg-background px-3 text-sm font-medium outline-none focus-visible:ring-2 focus-visible:ring-ring'
                >
                  {pharmaciesQuery.data.map((pharmacy) => <option key={pharmacy.id} value={pharmacy.id}>{pharmacy.name}</option>)}
                </select>
              </div>
              <Badge variant='outline' className='gap-1.5 px-2.5 py-1'><span className='size-1.5 rounded-full bg-emerald-500' /> {selectedPharmacy?.name ?? 'Select location'}</Badge>
            </div>

            <Card className='overflow-hidden rounded-xl border shadow-none'>
              <CardContent className='space-y-4 p-4 sm:p-5'>
                <div className='relative'>
                  <Search className='absolute left-4 top-1/2 size-5 -translate-y-1/2 text-muted-foreground' aria-hidden='true' />
                  <Input
                    id='pos-medicine-search'
                    value={search}
                    onChange={(event) => { setSearch(event.target.value); setActiveCategory('All') }}
                    placeholder='Search medicine, active ingredient, strength or barcode...'
                    aria-label='Search pharmacy medicines'
                    className='h-13 rounded-xl pl-12 pr-12 text-base shadow-none'
                  />
                  {search ? <button type='button' onClick={() => setSearch('')} aria-label='Clear medicine search' className='absolute right-4 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground'><X className='size-4' /></button> : <Barcode className='absolute right-4 top-1/2 size-5 -translate-y-1/2 text-muted-foreground' aria-hidden='true' />}
                </div>
                <div className='flex flex-wrap items-center gap-2'>
                  {categories.map((category) => (
                    <button
                      key={category}
                      type='button'
                      onClick={() => setActiveCategory(category)}
                      className={`rounded-full border px-3 py-1.5 text-xs font-medium transition-colors ${activeCategory === category ? 'border-primary bg-primary text-primary-foreground' : 'bg-background text-muted-foreground hover:bg-muted hover:text-foreground'}`}
                    >{category}</button>
                  ))}
                </div>
                <div className='flex items-center justify-between gap-2 border-t pt-3 text-xs text-muted-foreground'>
                  <span>{debouncedSearch.length >= 2 ? `${visibleProducts.length} matching medicines` : 'Search the pharmacy medicine catalogue'}</span>
                  <Button variant='ghost' size='sm' className='h-7 px-2' onClick={() => void productsQuery.refetch()} disabled={!activePharmacyId || debouncedSearch.length < 2 || productsQuery.isFetching}><RefreshCw className={`mr-1.5 size-3.5 ${productsQuery.isFetching ? 'animate-spin' : ''}`} /> Refresh</Button>
                </div>

                {debouncedSearch.length < 2 ? (
                  <div className='flex min-h-64 flex-col items-center justify-center rounded-lg border border-dashed bg-muted/15 px-5 text-center'>
                    <span className='flex size-12 items-center justify-center rounded-2xl bg-primary/10 text-primary'><ShoppingBag className='size-5' /></span>
                    <h2 className='mt-4 text-sm font-semibold'>Find a medicine</h2>
                    <p className='mt-1 max-w-sm text-sm text-muted-foreground'>Search by brand name, INN, dosage strength, form, manufacturer, SKU or barcode. Results include sellable products with current pharmacy stock.</p>
                  </div>
                ) : productsQuery.isPending ? (
                  <div className='grid gap-3 sm:grid-cols-2 2xl:grid-cols-3'>
                    {Array.from({ length: 6 }).map((_, index) => <div key={index} className='h-36 animate-pulse rounded-xl bg-muted' />)}
                  </div>
                ) : visibleProducts.length === 0 ? (
                  <div className='flex min-h-52 flex-col items-center justify-center rounded-lg border border-dashed text-center'>
                    <Search className='size-6 text-muted-foreground' />
                    <p className='mt-3 text-sm font-medium'>No medicines found</p>
                    <p className='mt-1 text-xs text-muted-foreground'>Try another name, active ingredient or barcode.</p>
                  </div>
                ) : (
                  <div className='grid gap-3 sm:grid-cols-2 2xl:grid-cols-3'>
                    {visibleProducts.map((product) => {
                      const inCart = cart.find((line) => line.product.id === product.id)
                      const unavailable = product.stock < 1
                      return (
                        <article key={product.id} className='group flex min-w-0 flex-col rounded-xl border bg-card p-4 transition-colors hover:border-primary/40 hover:bg-muted/20'>
                          <div className='flex items-start justify-between gap-2'>
                            <span className='flex size-9 shrink-0 items-center justify-center rounded-lg bg-primary/8 text-primary'><Package className='size-4' /></span>
                            <Badge variant={unavailable ? 'destructive' : 'secondary'}>{unavailable ? 'Out of stock' : `${product.stock} available`}</Badge>
                          </div>
                          <h3 className='mt-3 line-clamp-2 text-sm font-semibold leading-5'>{product.name}</h3>
                          <p className='mt-1 min-h-4 text-xs text-muted-foreground'>{[product.dosage_strength, product.dosage_form].filter(Boolean).join(' · ') || product.inn_name || 'Medicine'}</p>
                          <p className='mt-1 truncate text-xs text-muted-foreground'>{product.manufacturer || product.inn_name || `SKU ${product.sku}`}</p>
                          <div className='mt-auto flex items-end justify-between gap-2 pt-4'>
                            <div><p className='text-[11px] text-muted-foreground'>Unit price</p><p className='text-base font-semibold tabular-nums'>{money(product.price)}</p></div>
                            <Button size='sm' onClick={() => void addToSale(product)} disabled={unavailable || Boolean(inCart && inCart.quantity >= product.stock)}><Plus className='size-4' /> {inCart ? 'Add one' : 'Add'}</Button>
                          </div>
                        </article>
                      )
                    })}
                  </div>
                )}
              </CardContent>
            </Card>
          </section>

          <aside className='min-w-0'>
            <Card className='h-full overflow-hidden rounded-xl border shadow-none'>
              <div className='flex items-center justify-between border-b px-4 py-4'>
                <div><div className='flex items-center gap-2'><ShoppingCart className='size-4 text-primary' /><h2 className='font-semibold'>Current sale</h2><Badge variant='secondary'>{cartCount}</Badge></div><p className='mt-1 text-xs text-muted-foreground'>Receipt preview · not yet finalized</p></div>
                <Button variant='ghost' size='icon' aria-label='Clear current sale' onClick={() => { setCart([]); setCheckoutError(null) }} disabled={!cart.length}><Trash2 className='size-4 text-muted-foreground' /></Button>
              </div>
              <CardContent className='flex h-[calc(100%-73px)] flex-col p-0'>
                {completedSale ? (
                  <div className='flex flex-1 flex-col items-center justify-center p-6 text-center'>
                    <span className='flex size-14 items-center justify-center rounded-full bg-emerald-500/10 text-emerald-600'><Check className='size-7' /></span>
                    <h3 className='mt-4 text-lg font-semibold'>Sale completed</h3>
                    <p className='mt-1 text-sm text-muted-foreground'>Receipt {completedSale.receipt_number}</p>
                    <p className='mt-4 text-2xl font-semibold tabular-nums'>{money(Number(completedSale.total))}</p>
                    <div className='mt-5 w-full rounded-lg border p-3 text-left text-sm'>
                      {completedSale.items.map((item, index) => <div key={index} className='flex justify-between gap-3 py-1'><span>{item.product_name} × {item.quantity}</span><span className='tabular-nums'>{money(Number(item.line_total))}</span></div>)}
                      <div className='mt-2 flex justify-between border-t pt-2 font-semibold'><span>Change</span><span>{money(Number(completedSale.cash_change))}</span></div>
                    </div>
                    <Button className='mt-6 w-full' onClick={startNewSale}><CirclePlus className='size-4' /> Start new sale</Button>
                  </div>
                ) : cart.length === 0 ? (
                  <div className='flex flex-1 flex-col items-center justify-center px-6 py-12 text-center'>
                    <span className='flex size-12 items-center justify-center rounded-2xl bg-muted text-muted-foreground'><ShoppingCart className='size-5' /></span>
                    <h3 className='mt-4 text-sm font-semibold'>Your sale is empty</h3>
                    <p className='mt-1 max-w-xs text-xs leading-5 text-muted-foreground'>Search for a medicine and add it to the sale. Items and quantities will appear here.</p>
                  </div>
                ) : (
                  <>
                    <div className='min-h-0 flex-1 space-y-3 overflow-y-auto p-4'>
                      {cart.map((line) => {
                        const nearestLot = line.lots.find((lot) => lot.available_quantity > 0)
                        return (
                          <div key={line.product.id} className='border-b pb-3 last:border-0'>
                            <div className='flex items-start justify-between gap-3'>
                              <div className='min-w-0'><p className='text-sm font-medium leading-5'>{line.product.name}</p><p className='mt-0.5 text-xs text-muted-foreground'>{[line.product.dosage_strength, line.product.dosage_form].filter(Boolean).join(' · ') || line.product.sku}</p><p className='mt-1 text-[11px] text-muted-foreground'>{nearestLot ? `Lot ${nearestLot.lot_number || '—'} · ${dateLabel(nearestLot.expiry_date)}` : 'Lot details unavailable'}</p></div>
                              <p className='shrink-0 text-sm font-semibold tabular-nums'>{money(line.product.price * line.quantity)}</p>
                            </div>
                            <div className='mt-2 flex items-center justify-between'>
                              <span className='text-xs text-muted-foreground'>{money(line.product.price)} / unit</span>
                              <div className='flex items-center gap-1'>
                                <Button variant='outline' size='icon' className='size-7' aria-label={`Decrease ${line.product.name} quantity`} onClick={() => updateQuantity(line.product.id, line.quantity - 1)}><Minus className='size-3' /></Button>
                                <span className='w-8 text-center text-sm font-medium tabular-nums'>{line.quantity}</span>
                                <Button variant='outline' size='icon' className='size-7' aria-label={`Increase ${line.product.name} quantity`} disabled={line.quantity >= line.product.stock} onClick={() => updateQuantity(line.product.id, line.quantity + 1)}><Plus className='size-3' /></Button>
                                <Button variant='ghost' size='icon' className='size-7 text-muted-foreground hover:text-destructive' aria-label={`Remove ${line.product.name}`} onClick={() => updateQuantity(line.product.id, 0)}><X className='size-3' /></Button>
                              </div>
                            </div>
                          </div>
                        )
                      })}
                    </div>
                    <div className='space-y-3 border-t bg-muted/15 p-4'>
                      <div className='space-y-1.5 text-sm'>
                        <div className='flex justify-between text-muted-foreground'><span>Subtotal</span><span className='tabular-nums'>{money(subtotal)}</span></div>
                        <div className='flex justify-between font-semibold'><span>Total due</span><span className='text-lg tabular-nums'>{money(subtotal)}</span></div>
                      </div>
                      <div className='space-y-2'>
                        <p className='text-xs font-semibold text-muted-foreground'>Payment method</p>
                        <div className='grid grid-cols-3 gap-2'>
                          <div className='flex items-center justify-center gap-1.5 rounded-lg border border-primary bg-primary/5 px-2 py-2 text-xs font-medium text-primary'><Wallet className='size-3.5' /> Cash</div>
                          <div aria-disabled='true' title='Card terminal integration is not configured' className='flex items-center justify-center gap-1.5 rounded-lg border bg-muted/40 px-2 py-2 text-xs text-muted-foreground'><CreditCard className='size-3.5' /> Card</div>
                          <div aria-disabled='true' title='Online payment integration is not configured' className='flex items-center justify-center gap-1.5 rounded-lg border bg-muted/40 px-2 py-2 text-xs text-muted-foreground'><ChevronDown className='size-3.5' /> Online</div>
                        </div>
                      </div>
                      <div className='space-y-1.5'>
                        <label htmlFor='pos-cash-received' className='text-xs font-medium'>Cash received</label>
                        <Input id='pos-cash-received' inputMode='decimal' type='number' min='0' step='0.01' value={cashReceived} onChange={(event) => setCashReceived(event.target.value)} placeholder='0.00' />
                      </div>
                      <div className='flex justify-between text-xs'><span className='text-muted-foreground'>Change due</span><span className='font-semibold tabular-nums'>{money(change)}</span></div>
                      {checkoutError && <p role='alert' className='text-xs text-destructive'>{checkoutError}</p>}
                      <Button className='h-11 w-full' onClick={completeCashSale} disabled={!cart.length || received < subtotal || checkoutMutation.isPending}>
                        {checkoutMutation.isPending ? <RefreshCw className='size-4 animate-spin' /> : <Check className='size-4' />}
                        {checkoutMutation.isPending ? 'Processing sale...' : 'Confirm cash payment'}
                      </Button>
                      <p className='text-center text-[10px] leading-4 text-muted-foreground'>Stock is deducted and the receipt is issued only after the server confirms the transaction.</p>
                    </div>
                  </>
                )}
              </CardContent>
            </Card>
          </aside>
        </div>
      )}
    </main>
  )
}
