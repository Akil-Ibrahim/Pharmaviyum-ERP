import { Link, useSearch } from '@tanstack/react-router'
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'
import { AuthLayout } from './auth/auth-layout'
import { EssentysAuthForm } from './auth/essentys-auth-form'

export function EssentysSignIn() {
  const { redirect } = useSearch({ from: '/essentys/sign-in' })

  return (
    <AuthLayout>
      <div className='w-full max-w-sm'>
        <Card className='gap-4'>
          <CardHeader>
            <CardTitle className='text-lg tracking-tight'>
              Sign in to ESSENTYS
            </CardTitle>
            <CardDescription>
              Sign in with your verified email address to access the ESSENTYS
              infrastructure platform.
              <br /> Need an account?{' '}
              <Link
                to='/essentys/sign-up'
                className='underline underline-offset-4 hover:text-primary'
              >
                Register
              </Link>
            </CardDescription>
          </CardHeader>
          <CardContent>
            <EssentysAuthForm redirectTo={redirect} />
          </CardContent>
        </Card>
      </div>
    </AuthLayout>
  )
}
