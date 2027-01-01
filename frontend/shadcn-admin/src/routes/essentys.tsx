import { useState } from 'react'
import { createFileRoute, redirect } from '@tanstack/react-router'
import { toast } from 'sonner'
import { useAuthStore } from '@/stores/auth-store'
import { Button } from '@/components/ui/button'

export const Route = createFileRoute('/essentys')({
  beforeLoad: async ({ location }) => {
    const auth = useAuthStore.getState().auth
    const accessToken = auth.accessToken

    if (!accessToken) {
      throw redirect({
        to: '/essentys/sign-in',
        search: { redirect: location.href },
      })
    }

    const apiBaseUrl = (import.meta.env.VITE_API_URL ?? '').replace(/\/$/, '')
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
        to: '/essentys/sign-in',
        search: { redirect: location.href },
      })
    }

    if (!response.ok) {
      auth.reset()
      throw redirect({
        to: '/essentys/sign-in',
        search: { redirect: location.href },
      })
    }

    return { account: await response.json() }
  },
  component: EssentysHome,
})

function EssentysHome() {
  const [isSigningOut, setIsSigningOut] = useState(false)
  const account = Route.useRouteContext().account as {
    first_name: string | null
    last_name: string | null
    job_title: string | null
    email: string
  }
  const auth = useAuthStore.getState().auth

  async function handleSignOut() {
    setIsSigningOut(true)
    const token = auth.accessToken
    const apiBaseUrl = (import.meta.env.VITE_API_URL ?? '').replace(/\/$/, '')

    try {
      const response = await fetch(
        `${apiBaseUrl}/api/v1/essentys/auth/logout`,
        {
          method: 'POST',
          headers: { Authorization: `Bearer ${token}` },
        }
      )

      if (!response.ok) {
        throw new Error('The server could not revoke the ESSENTYS session.')
      }
    } catch {
      toast.error(
        'The browser session was cleared, but server-side revocation could not be confirmed.'
      )
    } finally {
      auth.reset()
      window.location.assign('/essentys/sign-in')
    }
  }

  return (
    <main className='mx-auto flex min-h-screen max-w-4xl flex-col justify-center gap-4 px-6'>
      <p className='text-sm font-medium tracking-widest text-muted-foreground'>
        ESSENTYS
      </p>
      <h1 className='text-3xl font-semibold'>
        Welcome, {account.first_name} {account.last_name}
      </h1>
      <p className='text-muted-foreground'>
        {account.job_title} · {account.email}
      </p>
      <p className='max-w-xl text-sm text-muted-foreground'>
        Your email address is verified. Infrastructure management features will
        appear here as they are implemented.
      </p>
      <div>
        <Button disabled={isSigningOut} onClick={handleSignOut}>
          {isSigningOut ? 'Signing out…' : 'Sign out'}
        </Button>
      </div>
    </main>
  )
}
