import { useEffect, useMemo, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { AlertCircle, Building2, CheckCircle2, Globe2, LoaderCircle, Pill, Search } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { apiFetch } from '@/lib/api-client'

type IngredientComponent = {
  ingredient_name: string
  strength_value: string | null
  strength_unit: string | null
  source_identifier: string | null
}

type DrugCatalogItem = {
  medicinal_product_id: number | null
  drug_reference_id: number | null
  inn_name: string
  atc_code: string | null
  ingredient_names: string[]
  ingredient_components: IngredientComponent[]
  brand_name: string | null
  product_type: string
  manufacturer: string | null
  strength: string | null
  dosage_form: string | null
  route: string | null
  package_description: string | null
  gtin: string | null
  regulatory_id: string | null
  authorization_country: string | null
  manufacturer_country: string | null
  authorization_status: string | null
  product_class: string | null
  source_record_id: string | null
  source_name: string | null
  review_status: string
}

type FilterKey = 'all' | 'reference' | 'branded' | 'generic' | 'pending'

const filters: Array<{ key: FilterKey; label: string }> = [
  { key: 'all', label: 'Все препараты' },
  { key: 'reference', label: 'Справочные' },
  { key: 'branded', label: 'Брендированные' },
  { key: 'generic', label: 'Дженерики' },
  { key: 'pending', label: 'Ожидают проверки' },
]

const productTypeLabel: Record<string, string> = {
  reference: 'Справочная запись',
  branded: 'Брендированный препарат',
  generic: 'Дженерик',
}

function DrugCard({ item }: { item: DrugCatalogItem }) {
  const isPending = item.review_status === 'pending_review'
  const ingredientSummary = item.ingredient_components.length
    ? item.ingredient_components.map((ingredient) =>
        [ingredient.ingredient_name, ingredient.strength_value, ingredient.strength_unit]
          .filter(Boolean)
          .join(' ')
      ).join(' + ')
    : item.ingredient_names.join(' + ') || item.inn_name

  return (
    <Card className='h-full transition-colors hover:border-primary/40'>
      <CardContent className='space-y-4 p-5'>
        <div className='flex flex-wrap items-start justify-between gap-2'>
          <div className='min-w-0'>
            <h3 className='text-base font-semibold leading-snug'>
              {item.brand_name || item.inn_name || 'Без торгового названия'}
            </h3>
            <p className='mt-1 text-sm text-muted-foreground'>{item.inn_name}</p>
          </div>
          <div className='flex flex-wrap gap-1.5'>
            <Badge variant='outline'>{productTypeLabel[item.product_type] || 'Препарат'}</Badge>
            {isPending ? (
              <Badge variant='secondary'>Не проверено</Badge>
            ) : (
              <Badge variant='outline' className='border-emerald-600/30 text-emerald-700 dark:text-emerald-400'>
                <CheckCircle2 className='mr-1 size-3' /> Проверено
              </Badge>
            )}
          </div>
        </div>

        <div className='rounded-lg bg-muted/50 p-3'>
          <p className='text-xs font-medium uppercase tracking-wide text-muted-foreground'>Действующие вещества</p>
          <p className='mt-1 text-sm font-medium'>{ingredientSummary}</p>
        </div>

        <dl className='grid grid-cols-1 gap-x-4 gap-y-3 text-sm sm:grid-cols-2'>
          <div>
            <dt className='text-xs text-muted-foreground'>Дозировка / форма</dt>
            <dd className='mt-0.5 font-medium'>{[item.strength, item.dosage_form].filter(Boolean).join(' · ') || 'Нет данных'}</dd>
          </div>
          <div>
            <dt className='text-xs text-muted-foreground'>Производитель</dt>
            <dd className='mt-0.5 font-medium'>{item.manufacturer || 'Не указан'}</dd>
          </div>
          <div>
            <dt className='text-xs text-muted-foreground'>Страна регистрации</dt>
            <dd className='mt-0.5 font-medium'>{item.authorization_country || 'Не указана'}</dd>
          </div>
          <div>
            <dt className='text-xs text-muted-foreground'>Страна производителя</dt>
            <dd className='mt-0.5 font-medium'>{item.manufacturer_country || 'Не указана'}</dd>
          </div>
        </dl>

        <div className='flex flex-wrap items-center gap-2 border-t pt-3 text-xs text-muted-foreground'>
          {item.atc_code && <span>ATC: {item.atc_code}</span>}
          {item.source_name && <span>Источник: {item.source_name}</span>}
          {item.authorization_status && <span>Статус: {item.authorization_status}</span>}
          {item.regulatory_id && <span>ID: {item.regulatory_id}</span>}
        </div>
        {isPending && (
          <p className='text-xs text-amber-700 dark:text-amber-400'>
            Запись из внешнего источника. Это справочная информация, а не подтверждение регистрации или разрешения на продажу.
          </p>
        )}
      </CardContent>
    </Card>
  )
}

export function DrugReferenceSearch() {
  const [search, setSearch] = useState('')
  const [debouncedSearch, setDebouncedSearch] = useState('')
  const [country, setCountry] = useState('')
  const [activeFilter, setActiveFilter] = useState<FilterKey>('all')

  useEffect(() => {
    const timer = window.setTimeout(() => setDebouncedSearch(search.trim()), 300)
    return () => window.clearTimeout(timer)
  }, [search])

  const query = useQuery({
    queryKey: ['drug-catalog-search', debouncedSearch, country.trim()],
    queryFn: () => {
      const params = new URLSearchParams({ q: debouncedSearch, limit: '100' })
      if (country.trim()) params.set('country', country.trim())
      return apiFetch<DrugCatalogItem[]>(`/drug-catalog/search?${params.toString()}`)
    },
    enabled: debouncedSearch.length >= 2,
    staleTime: 30_000,
  })

  const results = useMemo(() => query.data ?? [], [query.data])
  const visibleResults = useMemo(() => {
    if (activeFilter === 'all') return results
    if (activeFilter === 'pending') return results.filter((item) => item.review_status === 'pending_review')
    return results.filter((item) => item.product_type === activeFilter && item.review_status !== 'pending_review')
  }, [activeFilter, results])

  const uniqueIngredients = useMemo(
    () => new Set(visibleResults.map((item) => item.ingredient_names.join('|').toLocaleLowerCase())).size,
    [visibleResults]
  )

  return (
    <main className='space-y-6 p-4 sm:p-6'>
      <header className='space-y-2'>
        <div className='flex items-center gap-2 text-sm font-medium text-primary'>
          <Pill className='size-4' /> Международный справочник лекарств
        </div>
        <h1 className='text-2xl font-semibold tracking-tight sm:text-3xl'>Поиск препаратов и аналогов</h1>
        <p className='max-w-3xl text-sm text-muted-foreground'>
          Ищите по торговому названию, МНН, действующему веществу, производителю, дозировке, GTIN или регистрационному номеру.
        </p>
      </header>

      <Card>
        <CardContent className='space-y-4 p-4 sm:p-5'>
          <div className='grid gap-3 md:grid-cols-[minmax(0,1fr)_240px]'>
            <div className='relative'>
              <Search className='pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground' />
              <Input
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder='Например: парацетамол, Panadol, INN, производитель, GTIN...'
                className='h-11 pl-9'
                aria-label='Поиск лекарственного препарата'
              />
            </div>
            <div className='relative'>
              <Globe2 className='pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground' />
              <Input
                value={country}
                onChange={(event) => setCountry(event.target.value)}
                placeholder='Страна регистрации'
                className='h-11 pl-9'
                aria-label='Фильтр по стране регистрации'
              />
            </div>
          </div>
          <div className='flex flex-wrap gap-2' role='group' aria-label='Фильтр типов препаратов'>
            {filters.map((filter) => (
              <button
                key={filter.key}
                type='button'
                onClick={() => setActiveFilter(filter.key)}
                className={`rounded-full border px-3 py-1.5 text-sm transition-colors ${activeFilter === filter.key ? 'border-primary bg-primary text-primary-foreground' : 'border-border bg-background hover:bg-muted'}`}
                aria-pressed={activeFilter === filter.key}
              >
                {filter.label}
              </button>
            ))}
          </div>
        </CardContent>
      </Card>

      {debouncedSearch.length < 2 ? (
        <Card className='border-dashed'>
          <CardContent className='flex flex-col items-center gap-2 py-14 text-center'>
            <Search className='size-9 text-muted-foreground' />
            <h2 className='font-semibold'>Начните поиск</h2>
            <p className='max-w-lg text-sm text-muted-foreground'>Введите минимум два символа. Поиск проверит названия, МНН, состав и идентификаторы препаратов.</p>
          </CardContent>
        </Card>
      ) : query.isPending ? (
        <div className='flex items-center justify-center gap-2 py-14 text-sm text-muted-foreground'>
          <LoaderCircle className='size-4 animate-spin' /> Поиск по справочнику...
        </div>
      ) : query.isError ? (
        <div role='alert' className='flex items-center gap-2 rounded-lg border border-destructive/30 bg-destructive/5 p-4 text-sm text-destructive'>
          <AlertCircle className='size-4 shrink-0' />
          {query.error instanceof Error ? query.error.message : 'Не удалось выполнить поиск.'}
        </div>
      ) : (
        <>
          <div className='flex flex-wrap items-center justify-between gap-2'>
            <div>
              <p className='font-semibold'>Результаты поиска: {visibleResults.length}</p>
              <p className='text-xs text-muted-foreground'>Найдено групп действующих веществ: {uniqueIngredients}</p>
            </div>
            <p className='text-xs text-muted-foreground'>Данные зависят от покрытия подключённых источников</p>
          </div>
          {visibleResults.length ? (
            <div className='grid gap-4 xl:grid-cols-2'>
              {visibleResults.map((item, index) => (
                <DrugCard key={item.medicinal_product_id ?? `${item.source_name}-${item.source_record_id}-${index}`} item={item} />
              ))}
            </div>
          ) : (
            <Card className='border-dashed'>
              <CardContent className='flex flex-col items-center gap-2 py-12 text-center'>
                <Building2 className='size-8 text-muted-foreground' />
                <h2 className='font-semibold'>Совпадений не найдено</h2>
                <p className='text-sm text-muted-foreground'>Измените запрос или фильтр. Возможно, нужный препарат ещё не загружен или не прошёл проверку источника.</p>
              </CardContent>
            </Card>
          )}
          <p className='text-xs leading-relaxed text-muted-foreground'>
            Важно: совпадение по МНН или действующему веществу не доказывает фармацевтическую или терапевтическую взаимозаменяемость. Проверяйте состав, дозировку, форму выпуска и официальные регуляторные сведения.
          </p>
        </>
      )}
    </main>
  )
}
