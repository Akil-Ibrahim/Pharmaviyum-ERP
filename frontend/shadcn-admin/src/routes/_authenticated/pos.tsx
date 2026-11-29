import { createFileRoute } from '@tanstack/react-router'
import { PosWorkspace } from '@/features/pos/workspace'

export const Route = createFileRoute('/_authenticated/pos')({
  component: PosWorkspace,
})
