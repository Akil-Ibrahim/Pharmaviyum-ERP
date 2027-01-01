import { useState } from 'react'
import { z } from 'zod'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { Link, useNavigate } from '@tanstack/react-router'
import { Loader2, LogIn } from 'lucide-react'
import { toast } from 'sonner'
import { IconGoogle } from '@/assets/brand-icons'
import { useAuthStore } from '@/stores/auth-store'
import { cn } from '@/lib/utils'
import { Button } from '@/components/ui/button'
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from '@/components/ui/form'
import { Input } from '@/components/ui/input'
import { PasswordInput } from '@/components/password-input'

const formSchema = z.object({
  username: z.email('Please enter a valid email address.'),
  password: z.string().min(1, 'Please enter your password.'),
})

interface EssentysAuthFormProps extends React.HTMLAttributes<HTMLFormElement> {
  redirectTo?: string
}

export function EssentysAuthForm({
  className,
  redirectTo,
  ...props
}: EssentysAuthFormProps) {
  const [isLoading, setIsLoading] = useState(false)
  const [isResending, setIsResending] = useState(false)
  const navigate = useNavigate()
  const { auth } = useAuthStore()

  const form = useForm<z.infer<typeof formSchema>>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      username: '',
      password: '',
    },
  })

  async function onSubmit(data: z.infer<typeof formSchema>) {
    setIsLoading(true)

    try {
      const apiBaseUrl = (import.meta.env.VITE_API_URL ?? '').replace(/\/$/, '')
      const response = await fetch(`${apiBaseUrl}/api/v1/auth/token`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/x-www-form-urlencoded',
        },
        body: new URLSearchParams({
          username: data.username.trim(),
          password: data.password,
        }).toString(),
      })

      const result = await response.json().catch(() => ({}))

      if (!response.ok) {
        const requestId =
          response.headers.get('X-Request-ID') ??
          (typeof result?.error?.request_id === 'string'
            ? result.error.request_id
            : undefined)
        const message =
          result?.detail && typeof result.detail === 'string'
            ? result.detail
            : typeof result?.error?.message === 'string'
              ? result.error.message
              : `Authentication request failed (HTTP ${response.status})`

        throw new Error(
          requestId ? `${message} (Request ID: ${requestId})` : message
        )
      }

      auth.setAccessToken(result.access_token)

      const meResponse = await fetch(`${apiBaseUrl}/api/v1/auth/me`, {
        headers: {
          Authorization: `Bearer ${result.access_token}`,
        },
      })
      const me = await meResponse.json().catch(() => ({}))

      if (!meResponse.ok) {
        auth.reset()
        const requestId =
          meResponse.headers.get('X-Request-ID') ??
          (typeof me?.error?.request_id === 'string'
            ? me.error.request_id
            : undefined)
        const message =
          me?.detail && typeof me.detail === 'string'
            ? me.detail
            : typeof me?.error?.message === 'string'
              ? me.error.message
              : `Authenticated user request failed (HTTP ${meResponse.status})`

        throw new Error(
          requestId ? `${message} (Request ID: ${requestId})` : message
        )
      }

      const essentysMeResponse = await fetch(
        `${apiBaseUrl}/api/v1/essentys/auth/me`,
        {
          headers: {
            Authorization: `Bearer ${result.access_token}`,
          },
        }
      )
      const essentysMe = await essentysMeResponse.json().catch(() => ({}))

      if (!essentysMeResponse.ok) {
        auth.reset()
        const message =
          essentysMe?.detail === 'Email verification is required for ESSENTYS access'
            ? 'Please verify your email address using the link we sent you before signing in to ESSENTYS.'
            : typeof essentysMe?.detail === 'string'
              ? essentysMe.detail
              : 'Unable to verify ESSENTYS account access.'
        throw new Error(message)
      }

      auth.setUser(me)

      const targetPath = redirectTo || '/essentys'
      navigate({ to: targetPath, replace: true })
      toast.success(`Welcome to ESSENTYS, ${essentysMe.first_name}!`)
    } catch (error) {
      toast.error(
        error instanceof Error
          ? error.message
          : 'Unable to sign in. Please check the API connection and try again.'
      )
    } finally {
      setIsLoading(false)
    }
  }

  async function resendVerificationEmail() {
    const email = form.getValues('username').trim()
    if (!z.email().safeParse(email).success) {
      form.setError('username', {
        type: 'manual',
        message: 'Enter your email address first.',
      })
      return
    }

    setIsResending(true)
    try {
      const apiBaseUrl = (import.meta.env.VITE_API_URL ?? '').replace(/\/$/, '')
      const response = await fetch(
        `${apiBaseUrl}/api/v1/essentys/auth/resend-verification`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ email }),
        }
      )
      if (!response.ok) {
        throw new Error('Unable to request a verification email. Please try again.')
      }
      toast.success(
        'If the account needs verification, a new email will be sent shortly.'
      )
    } catch (error) {
      toast.error(
        error instanceof Error
          ? error.message
          : 'Unable to request a verification email.'
      )
    } finally {
      setIsResending(false)
    }
  }

  return (
    <Form {...form}>
      <form
        onSubmit={form.handleSubmit(onSubmit)}
        className={cn('grid gap-3', className)}
        {...props}
      >
        <FormField
          control={form.control}
          name='username'
          render={({ field }) => (
            <FormItem>
              <FormLabel>Email</FormLabel>
              <FormControl>
                <Input type='email' placeholder='name@example.com' autoComplete='email' {...field} />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />
        <FormField
          control={form.control}
          name='password'
          render={({ field }) => (
            <FormItem className='relative'>
              <FormLabel>Password</FormLabel>
              <FormControl>
                <PasswordInput placeholder='********' {...field} />
              </FormControl>
              <FormMessage />
              <Link
                to='/forgot-password'
                className='absolute inset-e-0 -top-0.5 text-sm font-medium text-muted-foreground hover:opacity-75'
              >
                Forgot password?
              </Link>
            </FormItem>
          )}
        />
        <Button className='mt-2' disabled={isLoading}>
          {isLoading ? <Loader2 className='animate-spin' /> : <LogIn />}
          Sign in
        </Button>

        <Button
          type='button'
          variant='ghost'
          className='w-full'
          disabled={isLoading || isResending}
          onClick={resendVerificationEmail}
        >
          {isResending && <Loader2 className='animate-spin' />}
          Resend verification email
        </Button>

        <div className='relative my-2'>
          <div className='absolute inset-0 flex items-center'>
            <span className='w-full border-t' />
          </div>
          <div className='relative flex justify-center text-xs uppercase'>
            <span className='bg-background px-2 text-muted-foreground'>
              Or continue with
            </span>
          </div>
        </div>

        <Button
          variant='outline'
          type='button'
          disabled={isLoading}
          className='w-full'
        >
          <IconGoogle className='h-4 w-4' /> Google
        </Button>
      </form>
    </Form>
  )
}
