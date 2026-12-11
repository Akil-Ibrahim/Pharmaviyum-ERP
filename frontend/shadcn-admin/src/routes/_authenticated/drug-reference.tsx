import { createFileRoute } from '@tanstack/react-router'
import { DrugReferenceSearch } from '@/features/drug-catalog/search'

export const Route = createFileRoute('/_authenticated/drug-reference')({
  component: DrugReferenceSearch,
})
