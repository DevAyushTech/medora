import { useState } from 'react'
import { Navigate, Outlet } from 'react-router-dom'
import { LoadingState } from '../../components/ui/LoadingState'
import { ErrorMessage } from '../../components/ui/ErrorMessage'
import { Button } from '../../components/ui/Button'
import { configurationMessage } from '../../lib/supabase/config'
import { useAuth } from './context'
import { authService } from './service'

export function AuthProblem() {
  const auth = useAuth()
  const [error, setError] = useState('')
  return (
    <main className="mx-auto max-w-xl space-y-4 p-8">
      <h1 className="text-2xl font-semibold">Connection required</h1>
      <ErrorMessage>
        {error ||
          auth.error ||
          `${configurationMessage} Allow tab storage in your browser.`}
      </ErrorMessage>
      {auth.status === 'error' && (
        <Button
          onClick={async () => {
            try {
              await authService.signOut()
            } catch {
              setError('Sign-out failed. Check your connection and retry.')
            }
          }}
        >
          Sign out and retry
        </Button>
      )}
      <Button variant="secondary" onClick={() => window.location.reload()}>
        Reload
      </Button>
    </main>
  )
}

export function RequireAuth() {
  const auth = useAuth()
  if (auth.status === 'loading')
    return (
      <main className="p-8">
        <LoadingState label="Restoring your session…" />
      </main>
    )
  if (auth.status === 'unconfigured' || auth.status === 'error') return <AuthProblem />
  if (auth.status !== 'authenticated') return <Navigate to="/login" replace />
  if (auth.recovery) return <Navigate to="/auth/update-password" replace />
  return <Outlet />
}
