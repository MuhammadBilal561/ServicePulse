import { zodResolver } from '@hookform/resolvers/zod'
import { useMutation } from '@tanstack/react-query'
import { useForm } from 'react-hook-form'
import { useLocation } from 'react-router'
import { z } from 'zod'

import { api } from '../api'
import { useAuth } from '../auth/auth-context'
import { Input } from '../components/form'
import { Alert, Button, TextLink } from '../components/ui'
import { isDemo } from '../layout/DemoBanner'
import { explainMissingAuth, showFormError } from '../lib/forms'
import { AuthLayout } from './AuthLayout'

const schema = z.object({
  email: z.string().trim().pipe(z.email('Enter a valid email address')),
  password: z.string().min(1, 'Enter your password'),
})

export function LoginPage() {
  const { signIn, ended } = useAuth()
  const location = useLocation()
  const { register, handleSubmit, setError, formState } = useForm({
    resolver: zodResolver(schema),
    defaultValues: { email: '', password: '' },
  })
  const login = useMutation({
    mutationFn: api.auth.login,
    onSuccess: signIn,
    onError: (error) => showFormError(explainMissingAuth(error), setError, ['email', 'password']),
  })
  const { errors } = formState

  return (
    <AuthLayout
      title="Sign in"
      footer={
        <>
          New here?{' '}
          <TextLink to="/register" state={location.state}>
            Create an account
          </TextLink>
        </>
      }
    >
      <form noValidate className="space-y-4" onSubmit={handleSubmit((values) => login.mutate(values))}>
        {ended === 'expired' && !errors.root && (
          <Alert tone="info">Your session has expired. Sign in again to continue.</Alert>
        )}
        {errors.root && <Alert>{errors.root.message}</Alert>}
        <Input label="Email" type="email" autoComplete="email" error={errors.email?.message} {...register('email')} />
        <Input
          label="Password"
          type="password"
          autoComplete="current-password"
          error={errors.password?.message}
          {...register('password')}
        />
        <Button type="submit" busy={login.isPending} className="w-full">
          Sign in
        </Button>
        {isDemo && <p className="text-[13px] text-muted">The demo account is in the frontend README.</p>}
      </form>
    </AuthLayout>
  )
}
