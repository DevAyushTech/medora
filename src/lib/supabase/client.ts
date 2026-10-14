import { createClient } from '@supabase/supabase-js'
import type { Database } from '../../types/database'
import { parseSupabaseConfig } from './config'

const config = parseSupabaseConfig(
  import.meta.env.VITE_SUPABASE_URL,
  import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY,
)
export const browserSupabaseConfig = config

// Fail closed if browser storage is blocked. Never fall back to localStorage.
function tabStorage() {
  try {
    const storage = window.sessionStorage
    storage.setItem('medora-storage-check', '1')
    storage.removeItem('medora-storage-check')
    return storage
  } catch {
    return null
  }
}
const storage = config ? tabStorage() : null
export const supabase =
  config && storage
    ? createClient<Database>(config.url, config.key, {
        global: {
          fetch: (input, init) =>
            fetch(input, {
              ...init,
              cache: 'no-store',
              signal: AbortSignal.any([
                AbortSignal.timeout(15000),
                ...(init?.signal ? [init.signal] : []),
              ]),
            }),
        },
        auth: {
          storage,
          storageKey: 'medora-auth',
          persistSession: true,
          autoRefreshToken: true,
          detectSessionInUrl: false,
          flowType: 'pkce',
        },
      })
    : null
