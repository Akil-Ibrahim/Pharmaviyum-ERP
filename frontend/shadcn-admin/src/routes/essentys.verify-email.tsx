import { useEffect, useRef, useState } from 'react'
import { Link, createFileRoute } from '@tanstack/react-router'
import { CheckCircle2, Loader2, MailCheck, XCircle } from 'lucide-react'
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { AuthLayout } from '@/features/auth/auth-layout'

export const Route = createFileRoute('/essentys/verify-email')({
  component: VerifyEmailPage,
})

function VerifyEmailPage() {
  const started = useRef(false)
  const [status, setStatus] = useState<'verifying' | 'success' | 'error'>(
    'verifying'
  )
  const [message, setMessage] = useState('Verifying your email address…')

  useEffect(() => {
    if (started.current) return
    started.current = true

    const token = new URLSearchParams(
      window.location.hash.slice(1)
    ).get('token')
    window.history.replaceState(
      null,
      '',
      window.location.pathname + window.location.search
    )

    if (!token) {
      queueMicrotask(() => {
        setStatus('error')
        setMessage('The verification link is missing or invalid.')
      })
      return
    }

    const apiBaseUrl = (import.meta.env.VITE_API_URL ?? '').replace(
      /\/$/,
      ''
    )
    void fetch(`${apiBaseUrl}/api/v1/essentys/auth/verify-email`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ token }),
    })
      .then(async (response) => {
        const result = await response.json().catch(() => ({}))
        if (!response.ok) {
          throw new Error(
            typeof result?.detail === 'string'
              ? result.detail
              : 'Unable to verify this email address.'
          )
        }
        setStatus('success')
        setMessage('Your email address is verified. You can now sign in.')
      })
      .catch((error: unknown) => {
        setStatus('error')
        setMessage(
          error instanceof Error
            ? error.message
            : 'Unable to verify this email address.'
        )
      })
  }, [])

  const Icon =
    status === 'success'
      ? CheckCircle2
      : status === 'error'
        ? XCircle
        : status === 'verifying'
          ? Loader2
          : MailCheck

  return (
    <AuthLayout>
      <Card className='w-full max-w-sm'>
        <CardHeader>
          <div className='mb-2 flex justify-center'>
            <Icon
              className={status === 'verifying' ? 'animate-spin' : ''}
              aria-hidden='true'
              size={32}
            />
          </div>
          <CardTitle className='text-center'>Email verification</CardTitle>
          <CardDescription className='text-center'>{message}</CardDescription>
        </CardHeader>
        <CardContent className='flex justify-center'>
          {status !== 'verifying' && (
            <Button asChild>
              <Link to='/essentys/sign-in'>Continue to sign in</Link>
            </Button>
          )}
        </CardContent>
      </Card>
    </AuthLayout>
  )
}
