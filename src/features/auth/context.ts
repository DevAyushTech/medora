import { createContext, useContext } from 'react'
import type { User } from '@supabase/supabase-js'

export type AuthState = {
  status: 'unconfigured' | 'loading' | 'authenticated' | 'anonymous' | 'error'
  user: User | null
  error: string | null
  recovery: boolean
}
export const AuthContext = createContext<AuthState | null>(null)
export function useAuth() {
  const value = useContext(AuthContext)
  if (!value) throw new Error('AuthProvider is required.')
  return value
}

export function useOptionalAuth() {
  return useContext(AuthContext)
}
