import { z } from 'zod'

const configSchema = z.object({
  url: z.string().refine((value) => {
    try {
      const url = new URL(value)
      return (
        !url.username &&
        !url.password &&
        !url.search &&
        !url.hash &&
        (url.protocol === 'https:' ||
          (url.protocol === 'http:' &&
            ['localhost', '127.0.0.1'].includes(url.hostname)))
      )
    } catch {
      return false
    }
  }, 'Enter a valid Supabase URL.'),
  key: z.string().regex(/^sb_publishable_[A-Za-z0-9_-]+$/),
})

export function parseSupabaseConfig(url: unknown, key: unknown) {
  const result = configSchema.safeParse({ url, key })
  return result.success ? result.data : null
}

export const configurationMessage =
  'MEDORA is not connected yet. Configure VITE_SUPABASE_URL and VITE_SUPABASE_PUBLISHABLE_KEY in your local environment, then restart Vite. Only public publishable keys are accepted.'
