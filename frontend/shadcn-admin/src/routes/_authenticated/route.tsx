import { createFileRoute, redirect } from '@tanstack/react-router'
import { AuthenticatedLayout } from '@/components/layout/authenticated-layout'
import { useAuthStore } from '@/stores/auth-store'

export const Route = createFileRoute('/_authenticated')({
  beforeLoad: async ({ location }) => {
    const auth = useAuthStore.getState().auth
    const accessToken = auth.accessToken

    if (!accessToken) {
      throw redirect({
        to: '/sign-in',
        search: { redirect: location.href },
      })
    }

    const apiBaseUrl = (import.meta.env.VITE_API_URL ?? '').replace(/\\/$/, '')
    let response: Response
    try {
      response = await fetch(
        `${apiBaseUrl}/api/v1/essentys/auth/me`,
        {
          headers: { Authorization: `Bearer ${accessToken}` },
        }
      )
    } catch {
      auth.reset()
      throw redirect({
        to: '/sign-in',
        search: { redirect: location.href },
      })
    }

    if (!response.ok) {
      auth.reset()
      throw redirect({
        to: '/sign-in',
        search: { redirect: location.href },
      })
    }
  },
  component: AuthenticatedLayout,
})
