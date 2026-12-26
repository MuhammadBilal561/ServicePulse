import { zodResolver } from '@hookform/resolvers/zod'
import { useMutation } from '@tanstack/react-query'
import { useForm } from 'react-hook-form'
import { useLocation } from 'react-router'
import { z } from 'zod'

import { api } from '../api'
import { useAuth } from '../auth/auth-context'
import { Input } from '../components/form'
import { Alert, Button, TextLink } from '../components/ui'
import { explainMissingAuth, showFormError } from '../lib/forms'
import { AuthLayout } from './AuthLayout'

// Lengths match the users table.
const schema = z
  .object({
    name: z.string().trim().min(1, 'Enter your name').max(100, 'Use 100 characters or fewer'),
    email: z.string().trim().max(255, 'Use 255 characters or fewer').pipe(z.email('Enter a valid email address')),
    password: z.string().min(8, 'Use at least 8 characters'),
    confirm: z.string(),
  })
  .refine((values) => values.password === values.confirm, { path: ['confirm'], message: 'The passwords don’t match' })

export function RegisterPage() {
  const { signIn } = useAuth()
  const location = useLocation()
  const { register, handleSubmit, setError, formState } = useForm({
    resolver: zodResolver(schema),
    defaultValues: { name: '', email: '', password: '', confirm: '' },
  })
  const create = useMutation({
    mutationFn: async ({ name, email, password }: z.infer<typeof schema>) => {
      await api.auth.register({ name, email, password })
      return api.auth.login({ email, password })
    },
    onSuccess: signIn,
    onError: (error) => showFormError(explainMissingAuth(error), setError, ['name', 'email', 'password']),
  })
  const { errors } = formState

  return (
    <AuthLayout
      title="Create an account"
      footer={
        <>
          Already registered?{' '}
          <TextLink to="/login" state={location.state}>
            Sign in
          </TextLink>
        </>
      }
    >
      <form noValidate className="space-y-4" onSubmit={handleSubmit((values) => create.mutate(values))}>
        {errors.root && <Alert>{errors.root.message}</Alert>}
        <Input label="Name" autoComplete="name" error={errors.name?.message} {...register('name')} />
        <Input label="Email" type="email" autoComplete="email" error={errors.email?.message} {...register('email')} />
        <Input
          label="Password"
          type="password"
          autoComplete="new-password"
          hint="At least 8 characters"
          error={errors.password?.message}
          {...register('password')}
        />
        <Input
          label="Confirm password"
          type="password"
          autoComplete="new-password"
          error={errors.confirm?.message}
          {...register('confirm')}
        />
        <Button type="submit" busy={create.isPending} className="w-full">
          Create account
        </Button>
      </form>
    </AuthLayout>
  )
}
