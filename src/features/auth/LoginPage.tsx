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
import { loginSchema } from './validation'
import { AuthProblem } from './AuthBoundary'

export function LoginPage() {
  const auth = useAuth()
  const [error, setError] = useState('')
  const [fields, setFields] = useState<Record<string, string>>({})
  const [pending, setPending] = useState(false)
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
                  Sign in with your provisioned account. Registration is not available.
                </p>
              </div>

              {unavailable && (
                <ErrorMessage>
                  {configurationMessage} Allow tab storage in your browser.
                </ErrorMessage>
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
                  const parsed = loginSchema.safeParse(
                    Object.fromEntries(new FormData(form)),
                  )
                  setFields({})
                  setError('')
                  if (!parsed.success) {
                    setFields(
                      Object.fromEntries(
                        parsed.error.issues.map((issue) => [
                          String(issue.path[0]),
                          issue.message,
                        ]),
                      ),
                    )
                    return
                  }
                  setPending(true)
                  try {
                    await authService.signIn(parsed.data.email, parsed.data.password)
                  } catch {
                    setError(
                      'Unable to sign in. Check your credentials and email verification, or try again later.',
                    )
                  } finally {
                    form.reset()
                    setPending(false)
                  }
                }}
              >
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
                  autoComplete="current-password"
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

              <Link
                className="mt-5 inline-block text-sm underline"
                to="/auth/reset-password"
              >
                Forgot your password?
              </Link>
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
