import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'

import { AuthContext, type AuthState } from '../../src/features/auth/context'
import { LoginPage } from '../../src/features/auth/LoginPage'
import { parseSupabaseConfig } from '../../src/lib/supabase/config'
import { emailSchema, passwordSchema } from '../../src/features/auth/validation'

const anonymous: AuthState = {
  status: 'anonymous',
  user: null,
  error: null,
  recovery: false,
}

function renderLogin(state: AuthState = anonymous) {
  return render(
    <AuthContext.Provider value={state}>
      <MemoryRouter>
        <LoginPage />
      </MemoryRouter>
    </AuthContext.Provider>,
  )
}

describe('authentication foundation', () => {
  it('validates email and password input', () => {
    expect(emailSchema.safeParse({ email: 'bad' }).success).toBe(false)
    expect(
      passwordSchema.safeParse({ password: 'short', confirmation: 'short' }).success,
    ).toBe(false)
    expect(
      passwordSchema.safeParse({
        password: 'a secure passphrase',
        confirmation: 'a secure passphrase',
      }).success,
    ).toBe(true)
  })

  it('does not pretend to connect when Supabase configuration is missing or malformed', () => {
    expect(parseSupabaseConfig('', '')).toBeNull()
    expect(
      parseSupabaseConfig('https://example.com?secret=value', 'sb_publishable_test'),
    ).toBeNull()
    expect(
      parseSupabaseConfig('https://project.supabase.co', 'sb_publishable_test'),
    ).toEqual({ url: 'https://project.supabase.co', key: 'sb_publishable_test' })
  })

  it('shows field validation errors without sending a request', async () => {
    const user = userEvent.setup()
    renderLogin()
    await user.click(screen.getByRole('button', { name: 'Sign in' }))
    expect(screen.getByText('Enter a valid email address.')).toBeInTheDocument()
    expect(screen.getByText('Enter your password.')).toBeInTheDocument()
  })

  it('shows a safe unconfigured state', () => {
    renderLogin({ status: 'unconfigured', user: null, error: null, recovery: false })
    expect(screen.getByText(/MEDORA is not connected yet/)).toBeInTheDocument()
    expect(screen.queryByText(/Preview Medical HQ/)).not.toBeInTheDocument()
  })
})
