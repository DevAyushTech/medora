import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Button } from '../../components/ui/Button'
import { ErrorMessage } from '../../components/ui/ErrorMessage'
import { authService } from './service'
import { useAuth } from './context'
import { recovery } from './recovery'
import { AuthProblem } from './AuthBoundary'

export function CallbackPage() {
  const auth = useAuth()
  const navigate = useNavigate()
  // PKCE sends a one-time code in the query. Remove it from the address bar before
  // rendering; the code is exchanged once and is never treated as a user identity.
  const [link] = useState(() => new URLSearchParams(window.location.search))
  const [error, setError] = useState('')
  const [pending, setPending] = useState(false)
  const code = link.get('code')
  useEffect(() => {
    window.history.replaceState(null, '', '/auth/callback')
  }, [])
  if (auth.status === 'unconfigured' || auth.status === 'error') return <AuthProblem />
  const valid = Boolean(code && code.length <= 2048)
  return (
    <main className="mx-auto max-w-lg space-y-5 p-8">
      <h1 className="text-2xl font-semibold">Continue to password setup</h1>
      <p>
        Confirm to use this single-use email link. Only a valid Supabase invitation or
        recovery link can create a session.
      </p>
      {(!valid || error) && (
        <ErrorMessage>
          {error ||
            'This link is invalid or unsupported. Request a new password reset link.'}
        </ErrorMessage>
      )}
      <Button
        disabled={!valid || pending}
        onClick={async () => {
          if (!code) return
          setPending(true)
          setError('')
          try {
            const userId = await authService.exchangeCode(code)
            recovery.begin(userId)
            navigate('/auth/update-password', { replace: true })
          } catch {
            setError(
              'This link is invalid or has expired. Request a new password reset link.',
            )
          } finally {
            setPending(false)
          }
        }}
      >
        {pending ? 'Verifying…' : 'Continue'}
      </Button>
      <Link className="block underline" to="/auth/reset-password">
        Request a new reset link
      </Link>
    </main>
  )
}
