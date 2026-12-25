import { Navigate, Outlet, useLocation } from 'react-router'

import { errorMessage } from '../api/client'
import { ErrorState, Loading } from '../components/ui'
import { useAuth } from './auth-context'

/** Pages that need a session. */
export function RequireAuth() {
  const { status, error, retry, ended } = useAuth()
  const location = useLocation()
  if (status === 'loading') return <Loading label="Checking your session" />
  if (status === 'error') return <ErrorState message={errorMessage(error)} onRetry={retry} />
  if (status === 'signed-out') {
    // After signing out on purpose, the next sign-in starts from the dashboard.
    const from = ended === 'signed-out' ? undefined : location.pathname + location.search
    return <Navigate to="/login" replace state={{ from }} />
  }
  return <Outlet />
}

/** Login and register: signed-in users go on to the page they wanted. */
export function GuestOnly() {
  const { status } = useAuth()
  const location = useLocation()
  if (status === 'signed-in') return <Navigate to={(location.state as { from?: string } | null)?.from ?? '/'} replace />
  if (status === 'loading') return <Loading label="Checking your session" />
  return <Outlet />
}
