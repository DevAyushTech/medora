import { useEffect, useState } from 'react'
import type { ReactNode } from 'react'
import type { SupabaseClient } from '@supabase/supabase-js'
import { supabase } from '../../lib/supabase/client'
import type { Database } from '../../types/database'
import { AuthContext } from './context'
import type { AuthState } from './context'
import { recovery } from './recovery'

export function AuthProvider({
  children,
  client = supabase,
}: {
  children: ReactNode
  client?: SupabaseClient<Database> | null
}) {
  const [state, setState] = useState<AuthState>({
    status: client ? 'loading' : 'unconfigured',
    user: null,
    error: null,
    recovery: false,
  })

  useEffect(() => {
    if (!client) return
    let active = true
    let revision = 0
    async function restore() {
      if (!client) return
      const current = ++revision
      try {
        const { data, error } = await client.auth.getSession()
        if (!active || current !== revision) return
        if (error) throw error
        if (!data.session) {
          recovery.clear()
          setState({ status: 'anonymous', user: null, error: null, recovery: false })
          return
        }
        // Revalidate with Auth; never authorize from browser storage alone.
        const result = await client.auth.getUser()
        if (!active || current !== revision) return
        if (result.error || !result.data.user) {
          await client.auth.signOut({ scope: 'local' }).catch(() => undefined)
          if (active && current === revision) {
            setState({
              status: 'anonymous',
              user: null,
              error: 'Your session expired. Sign in again to continue.',
              recovery: false,
            })
          }
          return
        }
        const user = result.data.user
        const profile = await client
          .from('profiles')
          .select('id')
          .eq('id', user.id)
          .maybeSingle()
        if (!active || current !== revision) return
        if (profile.error || !profile.data) throw new Error('Account not provisioned')
        setState({
          status: 'authenticated',
          user,
          error: null,
          recovery: recovery.matches(user.id),
        })
      } catch {
        if (active && current === revision)
          setState({
            status: 'error',
            user: null,
            recovery: false,
            error:
              'Your session could not be verified, or this account has not been provisioned. Check your connection, then sign out and try again.',
          })
      }
    }
    const {
      data: { subscription },
    } = client.auth.onAuthStateChange((event, session) => {
      if (event === 'SIGNED_OUT') {
        ++revision
        recovery.clear()
        setState({
          status: 'anonymous',
          user: null,
          error: 'You have been signed out. Sign in to continue.',
          recovery: false,
        })
      } else {
        if (event === 'PASSWORD_RECOVERY' && session) recovery.begin(session.user.id)
        // No async Supabase calls while the Auth callback holds its lock.
        queueMicrotask(() => {
          if (active) void restore()
        })
      }
    })
    void restore()
    return () => {
      active = false
      ++revision
      subscription.unsubscribe()
    }
  }, [client])

  return <AuthContext.Provider value={state}>{children}</AuthContext.Provider>
}
