import { createFileRoute } from '@tanstack/react-router'
import { EssentysSignIn } from '@/features/essentys-sign-in'

export const Route = createFileRoute('/essentys/sign-in')({
  component: EssentysSignIn,
})
