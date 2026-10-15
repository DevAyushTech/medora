import { z } from 'zod'

export type Env = (key: string) => string | undefined
const origin = z
  .string()
  .url()
  .refine((value) => {
    const url = new URL(value)
    return (
      url.origin === value &&
      !url.username &&
      !url.password &&
      (url.protocol === 'https:' ||
        (url.protocol === 'http:' && ['localhost', '127.0.0.1'].includes(url.hostname)))
    )
  })
const configSchema = z.object({
  provider: z.literal('openrouter'),
  apiKey: z.string().trim().min(1),
  model: z.string().regex(/^[a-zA-Z0-9._:/-]{1,100}$/),
  allowedOrigin: origin,
  maxInputCharacters: z.coerce.number().int().min(1000).max(36000),
  maxOutputTokens: z.coerce.number().int().min(200).max(2000),
  dailyLimit: z.coerce.number().int().min(1).max(100),
  minIntervalSeconds: z.coerce.number().int().min(2).max(60),
})
export type TutorConfig = z.infer<typeof configSchema>

export function parseTutorConfig(env: Env): TutorConfig | null {
  const parsed = configSchema.safeParse({
    provider: env('AI_TUTOR_PROVIDER'),
    apiKey: env('AI_TUTOR_API_KEY'),
    model: env('AI_TUTOR_MODEL'),
    allowedOrigin: env('AI_TUTOR_ALLOWED_ORIGIN'),
    maxInputCharacters: env('AI_TUTOR_MAX_INPUT_CHARACTERS') ?? 24000,
    maxOutputTokens: env('AI_TUTOR_MAX_OUTPUT_TOKENS') ?? 1600,
    dailyLimit: env('AI_TUTOR_DAILY_LIMIT') ?? 20,
    minIntervalSeconds: env('AI_TUTOR_MIN_INTERVAL_SECONDS') ?? 3,
  })
  // Invalid values fail closed rather than silently enabling more expensive defaults.
  return parsed.success ? parsed.data : null
}

export function allowedTutorOrigin(env: Env) {
  const parsed = origin.safeParse(env('AI_TUTOR_ALLOWED_ORIGIN'))
  return parsed.success ? parsed.data : null
}

export function isValidSupabaseUrl(value: string | undefined) {
  if (!value) return false
  try {
    const url = new URL(value)
    return (
      url.origin === value &&
      !url.username &&
      !url.password &&
      (url.protocol === 'https:' ||
        (url.protocol === 'http:' && ['localhost', '127.0.0.1'].includes(url.hostname)))
    )
  } catch {
    return false
  }
}
