import { z } from 'zod'
import { createFileRoute } from '@tanstack/react-router'
import { EssentysSignIn } from '@/features/essentys-sign-in'

const searchSchema = z.object({
  redirect: z.string().optional(),
})

export const Route = createFileRoute('/essentys/sign-in')({
  component: EssentysSignIn,
  validateSearch: searchSchema,
})
