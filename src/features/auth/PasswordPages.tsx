import { useState } from 'react'
import type { ReactNode } from 'react'
import { Link, Navigate, useNavigate } from 'react-router-dom'
import { Button } from '../../components/ui/Button'
import { Input } from '../../components/ui/Input'
import { ErrorMessage } from '../../components/ui/ErrorMessage'
import { LoadingState } from '../../components/ui/LoadingState'
import { useAuth } from './context'
import { authService } from './service'
import { emailSchema, passwordSchema } from './validation'
import { recovery } from './recovery'
import { AuthProblem } from './AuthBoundary'

function Frame({ title, children }: { title: string; children: ReactNode }) {
  return (
    <main className="mx-auto max-w-lg space-y-5 p-6 sm:py-16">
      <h1 className="text-3xl font-semibold text-clinical-navy">{title}</h1>
      {children}
      <Link className="inline-block text-sm underline" to="/login">
        Back to sign in
      </Link>
    </main>
  )
}

export function ResetPasswordPage() {
  const auth = useAuth()
  const [status, setStatus] = useState<'idle' | 'pending' | 'sent'>('idle')
  const [error, setError] = useState('')
  if (auth.status === 'unconfigured' || auth.status === 'error') return <AuthProblem />
  return (
    <Frame title="Reset your password">
      {error && <ErrorMessage>{error}</ErrorMessage>}
      {status === 'sent' ? (
        <p role="status">
          If this email belongs to an eligible account, a password reset link will
          arrive shortly. Check your spam folder too.
        </p>
      ) : (
        <form
          noValidate
          className="space-y-4"
          onSubmit={async (event) => {
            event.preventDefault()
            const parsed = emailSchema.safeParse(
              Object.fromEntries(new FormData(event.currentTarget)),
            )
            if (!parsed.success) {
              setError('Enter a valid email address.')
              return
            }
            setError('')
            setStatus('pending')
            try {
              await authService.requestReset(parsed.data.email)
              setStatus('sent')
            } catch {
              setError(
                'The request could not be completed. Wait a moment and try again.',
              )
              setStatus('idle')
            }
          }}
        >
          <Input
            label="Email address"
            name="email"
            type="email"
            autoComplete="email"
            disabled={status === 'pending'}
          />
          <Button type="submit" disabled={status === 'pending'}>
            {status === 'pending' ? 'Sending…' : 'Send reset link'}
          </Button>
        </form>
      )}
    </Frame>
  )
}

export function UpdatePasswordPage() {
  const auth = useAuth()
  const navigate = useNavigate()
  const [error, setError] = useState('')
  const [pending, setPending] = useState(false)
  const [saved, setSaved] = useState(false)
  if (auth.status === 'loading')
    return <LoadingState label="Verifying your recovery session…" />
  if (auth.status === 'unconfigured' || auth.status === 'error') return <AuthProblem />
  if (auth.status !== 'authenticated' || (!auth.recovery && !saved))
    return <Navigate to="/auth/reset-password" replace />
  async function finish() {
    await authService.signOut()
    recovery.clear()
    navigate('/login', { replace: true })
  }
  return (
    <Frame title="Choose a new password">
      {error && <ErrorMessage>{error}</ErrorMessage>}
      {saved ? (
        <>
          <p role="status">
            Password updated. Sign out to finish recovery, then sign in with your new
            password.
          </p>
          <Button
            onClick={() => {
              void finish().catch(() =>
                setError('Sign-out failed. Check your connection and retry.'),
              )
            }}
          >
            Finish recovery
          </Button>
        </>
      ) : (
        <form
          noValidate
          className="space-y-4"
          onSubmit={async (event) => {
            event.preventDefault()
            const form = event.currentTarget
            const parsed = passwordSchema.safeParse(
              Object.fromEntries(new FormData(form)),
            )
            if (!parsed.success) {
              setError(parsed.error.issues[0].message)
              return
            }
            setError('')
            setPending(true)
            try {
              await authService.updatePassword(parsed.data.password)
              setSaved(true)
              form.reset()
              await finish()
            } catch {
              setError(
                'Could not finish password recovery. Check your connection and try again, or request a new link.',
              )
            } finally {
              setPending(false)
            }
          }}
        >
          <Input
            name="password"
            label="New password"
            type="password"
            autoComplete="new-password"
            hint="Use 12–128 characters, ideally a unique passphrase."
            disabled={pending}
          />
          <Input
            name="confirmation"
            label="Confirm new password"
            type="password"
            autoComplete="new-password"
            disabled={pending}
          />
          <Button type="submit" disabled={pending}>
            {pending ? 'Updating…' : 'Update password'}
          </Button>
        </form>
      )}
    </Frame>
  )
}
