import { Link } from '@tanstack/react-router'
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'
import { AuthLayout } from './auth/auth-layout'
import { EssentysSignUpForm } from './auth/essentys-sign-up-form'

export function EssentysSignUp() {
  return (
    <AuthLayout>
      <Card className='w-full max-w-md gap-4'>
        <CardHeader>
          <CardTitle className='text-lg tracking-tight'>
            Create your ESSENTYS account
          </CardTitle>
          <CardDescription>
            Enter your details to register. We will send a verification link to
            your email.
            <br /> Already registered?{' '}
            <Link
              to='/essentys/sign-in'
              className='underline underline-offset-4 hover:text-primary'
            >
              Sign in
            </Link>
          </CardDescription>
        </CardHeader>
        <CardContent>
          <EssentysSignUpForm />
        </CardContent>
      </Card>
    </AuthLayout>
  )
}
