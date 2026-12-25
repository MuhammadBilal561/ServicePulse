import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react'

import { api } from '../api'
import { onUnauthorized } from '../api/client'
import { clearToken, getToken, setToken as storeToken } from '../api/token'
import type { Session } from '../api/types'
import { AuthContext, type Auth } from './auth-context'

export function AuthProvider({ children }: { children: ReactNode }) {
  const client = useQueryClient()
  const [token, setToken] = useState(getToken)
  const [ended, setEnded] = useState<Auth['ended']>(null)
  const me = useQuery({
    queryKey: ['me', token],
    queryFn: ({ signal }) => api.auth.me(signal),
    enabled: token !== null,
    staleTime: Infinity,
  })

  const end = useCallback(
    (reason: Auth['ended']) => {
      clearToken()
      setToken(null)
      setEnded(reason)
      // The next person on this tab must not see this user's data.
      client.clear()
    },
    [client],
  )

  useEffect(() => onUnauthorized(() => end('expired')), [end])

  const signIn = useCallback(
    (session: Session) => {
      client.clear()
      storeToken(session.access_token)
      client.setQueryData(['me', session.access_token], session.user)
      setToken(session.access_token)
      setEnded(null)
    },
    [client],
  )

  const { data, isError, error, refetch } = me
  const auth = useMemo<Auth>(
    () => ({
      status: token === null ? 'signed-out' : data ? 'signed-in' : isError ? 'error' : 'loading',
      user: token === null ? null : (data ?? null),
      error,
      ended,
      signIn,
      signOut: () => end('signed-out'),
      retry: () => void refetch(),
    }),
    [token, data, isError, error, ended, signIn, end, refetch],
  )

  return <AuthContext value={auth}>{children}</AuthContext>
}
