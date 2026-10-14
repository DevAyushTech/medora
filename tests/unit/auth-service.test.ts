import type { SupabaseClient } from '@supabase/supabase-js'

import { createAuthService } from '../../src/features/auth/service'
import type { Database } from '../../src/types/database'

function clientWithAuth(auth: Record<string, unknown>) {
  return { auth } as unknown as SupabaseClient<Database>
}

describe('authentication service', () => {
  it('passes sign-in credentials to Supabase and does not accept a user id', async () => {
    const signInWithPassword = vi.fn().mockResolvedValue({ data: {}, error: null })
    const service = createAuthService(clientWithAuth({ signInWithPassword }))

    await service.signIn('student@example.com', 'a password')

    expect(signInWithPassword).toHaveBeenCalledWith({
      email: 'student@example.com',
      password: 'a password',
    })
  })

  it('converts provider failures into safe user-facing messages', async () => {
    const signInWithPassword = vi.fn().mockResolvedValue({
      data: {},
      error: new Error('provider detail that must not reach the UI'),
    })
    const service = createAuthService(clientWithAuth({ signInWithPassword }))

    await expect(service.signIn('student@example.com', 'wrong')).rejects.toThrow(
      'Unable to sign in. Check your credentials and email verification, or try again later.',
    )
  })

  it('uses the configured callback for password recovery', async () => {
    const resetPasswordForEmail = vi.fn().mockResolvedValue({ error: null })
    const service = createAuthService(clientWithAuth({ resetPasswordForEmail }))

    await service.requestReset('student@example.com')

    expect(resetPasswordForEmail).toHaveBeenCalledWith('student@example.com', {
      redirectTo: `${window.location.origin}/auth/callback`,
    })
  })
})
