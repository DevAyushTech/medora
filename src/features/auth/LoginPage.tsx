import { LockKeyhole, ShieldCheck } from 'lucide-react'
import { useState } from 'react'
import { Link, Navigate } from 'react-router-dom'

import { BrandMark } from '../../components/layout/BrandMark'
import { Button } from '../../components/ui/Button'
import { Card, CardContent } from '../../components/ui/Card'
import { Input } from '../../components/ui/Input'
import { ErrorMessage } from '../../components/ui/ErrorMessage'
import { LoadingState } from '../../components/ui/LoadingState'
import { configurationMessage } from '../../lib/supabase/config'
import { useAuth } from './context'
import { authService } from './service'
import { loginSchema, passwordSchema } from './validation'
import { AuthProblem } from './AuthBoundary'

export function LoginPage() {
  const auth = useAuth()
  const [error, setError] = useState('')
  const [fields, setFields] = useState<Record<string, string>>({})
  const [pending, setPending] = useState(false)
  const [registering, setRegistering] = useState(false)
  const [notice, setNotice] = useState('')
  if (auth.status === 'loading')
    return (
      <main className="p-8">
        <LoadingState label="Restoring your session…" />
      </main>
    )
  if (auth.status === 'authenticated')
    return <Navigate to={auth.recovery ? '/auth/update-password' : '/app'} replace />
  if (auth.status === 'error') return <AuthProblem />
  const unavailable = auth.status === 'unconfigured'
  return (
    <main className="min-h-screen bg-warm-ivory px-4 py-8 sm:px-8 sm:py-12">
      <div className="mx-auto flex min-h-[calc(100vh-4rem)] max-w-6xl flex-col justify-between gap-12">
        <BrandMark showTagline />

        <div className="grid items-center gap-12 lg:grid-cols-[minmax(0,1fr)_minmax(25rem,28rem)] lg:gap-24">
          <section aria-labelledby="login-heading" className="max-w-xl">
            <p className="mb-5 inline-flex items-center gap-2 rounded-full bg-medical-sage px-3 py-1.5 text-xs font-semibold uppercase tracking-[0.16em] text-clinical-navy">
              <ShieldCheck aria-hidden="true" className="size-4" />
              Private study space
            </p>
            <h1
              className="font-serif text-5xl leading-[1.05] tracking-tight text-clinical-navy sm:text-7xl"
              id="login-heading"
            >
              Keep learning close.
            </h1>
            <p className="mt-6 max-w-lg text-lg leading-relaxed text-ink/65">
              A quiet place for your subjects, your questions, and the doctor you are
              becoming.
            </p>
          </section>

          <Card className="w-full">
            <CardContent className="p-6 sm:p-8">
              <div className="mb-7">
                <div className="mb-4 grid size-11 place-items-center rounded-2xl bg-clinical-navy text-white">
                  <LockKeyhole aria-hidden="true" className="size-5" />
                </div>
                <h2 className="text-2xl font-semibold tracking-tight text-clinical-navy">
                  Sign in to MEDORA
                </h2>
                <p className="mt-2 text-sm leading-relaxed text-ink/60">
                  Sign in to your account, or create one with your email.
                </p>
              </div>

              {unavailable && (
                <ErrorMessage>
                  {configurationMessage} Allow tab storage in your browser.
                </ErrorMessage>
              )}
              {notice && (
                <p
                  aria-live="polite"
                  className="mb-4 rounded-xl bg-soft-teal px-3 py-2 text-sm"
                >
                  {notice}
                </p>
              )}
              {(error || auth.error) && (
                <ErrorMessage>{error || auth.error}</ErrorMessage>
              )}
              <form
                className="mt-5 space-y-5"
                noValidate
                onSubmit={async (event) => {
                  event.preventDefault()
                  const form = event.currentTarget
                  const formValues = Object.fromEntries(new FormData(form))
                  const parsed = loginSchema.safeParse(formValues)
                  const registrationPassword = registering
                    ? passwordSchema.safeParse({
                        password: String(formValues.password ?? ''),
                        confirmation: String(formValues.password ?? ''),
                      })
                    : null
                  setFields({})
                  setError('')
                  setNotice('')
                  if (
                    !parsed.success ||
                    (registrationPassword && !registrationPassword.success)
                  ) {
                    setFields(
                      Object.fromEntries(
                        [
                          ...(parsed.success ? [] : parsed.error.issues),
                          ...(registrationPassword && !registrationPassword.success
                            ? registrationPassword.error.issues
                            : []),
                        ].map((issue) => [String(issue.path[0]), issue.message]),
                      ),
                    )
                    return
                  }
                  setPending(true)
                  try {
                    if (registering) {
                      const name = String(formValues.display_name ?? '').trim()
                      if (!name) {
                        setFields({ display_name: 'Enter your name.' })
                        return
                      }
                      const result = await authService.signUp(
                        parsed.data.email,
                        parsed.data.password,
                        name,
                      )
                      setNotice(
                        result.needsEmailConfirmation
                          ? 'Account created. Check your email to confirm, then sign in.'
                          : 'Account created. You are signed in.',
                      )
                      if (result.needsEmailConfirmation) setRegistering(false)
                    } else {
                      await authService.signIn(parsed.data.email, parsed.data.password)
                    }
                  } catch {
                    setError(
                      registering
                        ? 'Unable to create your account. Check the details and try again.'
                        : 'Unable to sign in. Check your credentials and email verification, or try again later.',
                    )
                  } finally {
                    form.reset()
                    setPending(false)
                  }
                }}
              >
                {registering && (
                  <Input
                    name="display_name"
                    error={fields.display_name}
                    disabled={unavailable || pending}
                    autoComplete="name"
                    label="Your name"
                    placeholder="Name"
                  />
                )}
                <Input
                  name="email"
                  error={fields.email}
                  disabled={unavailable || pending}
                  autoComplete="email"
                  label="Email address"
                  placeholder="student@example.com"
                  type="email"
                />
                <Input
                  name="password"
                  error={fields.password}
                  disabled={unavailable || pending}
                  autoComplete={registering ? 'new-password' : 'current-password'}
                  label="Password"
                  placeholder="••••••••••••"
                  type="password"
                />
                <Button
                  className="w-full"
                  disabled={unavailable || pending}
                  type="submit"
                >
                  {pending ? 'Signing in…' : 'Sign in'}
                </Button>
              </form>

              <button
                type="button"
                className="mt-4 block text-sm underline"
                onClick={() => {
                  setRegistering((value) => !value)
                  setError('')
                  setNotice('')
                  setFields({})
                }}
              >
                {registering
                  ? 'Already have an account? Sign in'
                  : 'New here? Create an account'}
              </button>
              {!registering && (
                <Link
                  className="mt-5 inline-block text-sm underline"
                  to="/auth/reset-password"
                >
                  Forgot your password?
                </Link>
              )}
            </CardContent>
          </Card>
        </div>

        <p className="text-sm text-ink/50">
          A private companion for the doctor you're becoming.
        </p>
      </div>
    </main>
  )
}
