import type { SupabaseClient } from '@supabase/supabase-js'
import type { Database } from '../../types/database'
import { supabase } from '../../lib/supabase/client'

// Messages are deliberately fixed; provider errors may contain identifying details.
export function createAuthService(client: SupabaseClient<Database> | null) {
  function required() {
    if (!client)
      throw new Error('Authentication is unavailable. Check the connection settings.')
    return client
  }
  return {
    async signUp(email: string, password: string, displayName: string) {
      const { data, error } = await required().auth.signUp({
        email,
        password,
        options: { data: { display_name: displayName.trim() } },
      })
      if (error)
        throw new Error(
          'Registration could not be completed. Check your details or try again later.',
        )
      return { needsEmailConfirmation: !data.session }
    },
    async signIn(email: string, password: string) {
      const { error } = await required().auth.signInWithPassword({ email, password })
      if (error)
        throw new Error(
          'Unable to sign in. Check your credentials and email verification, or try again later.',
        )
    },
    async signOut() {
      const { error } = await required().auth.signOut({ scope: 'local' })
      if (error)
        throw new Error(
          'Sign-out could not be completed. Check your connection and try again.',
        )
    },
    async requestReset(email: string) {
      const { error } = await required().auth.resetPasswordForEmail(email, {
        redirectTo: `${window.location.origin}/auth/callback`,
      })
      if (error)
        throw new Error(
          'The request could not be completed. Wait a moment and try again.',
        )
    },
    async verifyLink(token_hash: string, type: 'recovery' | 'invite') {
      const { data, error } = await required().auth.verifyOtp({ token_hash, type })
      if (error || !data.session)
        throw new Error(
          'This link is invalid or has expired. Request a new password reset link.',
        )
      return data.session.user.id
    },
    async exchangeCode(code: string) {
      const { data, error } = await required().auth.exchangeCodeForSession(code)
      if (error || !data.session)
        throw new Error(
          'This link is invalid or has expired. Request a new password reset link.',
        )
      return data.session.user.id
    },
    async updatePassword(password: string) {
      const api = required()
      const { data, error: userError } = await api.auth.getUser()
      if (userError || !data.user)
        throw new Error('Your recovery session has expired. Request a new link.')
      const { error } = await api.auth.updateUser({ password })
      if (error)
        throw new Error(
          'Password could not be updated. Choose a different password or request a new recovery link.',
        )
    },
  }
}

export const authService = createAuthService(supabase)
