import { createContext, useContext } from 'react'

import type { Session, User } from '../api/types'

export interface Auth {
  status: 'loading' | 'signed-in' | 'signed-out' | 'error'
  user: User | null
  error: unknown
  /** Why there is no session, so the login page can explain it. */
  ended: 'expired' | 'signed-out' | null
  signIn: (session: Session) => void
  signOut: () => void
  retry: () => void
}

export const AuthContext = createContext<Auth | null>(null)

export function useAuth() {
  const auth = useContext(AuthContext)
  if (!auth) throw new Error('useAuth needs an AuthProvider above it')
  return auth
}
