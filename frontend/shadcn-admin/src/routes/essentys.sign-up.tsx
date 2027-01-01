import { createFileRoute } from '@tanstack/react-router'
import { EssentysSignUp } from '@/features/essentys-sign-up'

export const Route = createFileRoute('/essentys/sign-up')({
  component: EssentysSignUp,
})
