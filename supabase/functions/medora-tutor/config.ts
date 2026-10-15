import { z } from 'zod'

export type Env = (key: string) => string | undefined
export type TutorProviderName = 'groq' | 'openrouter'
export type TutorProviderConfig = {
  name: TutorProviderName
  apiKey: string
  model: string
}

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
const model = z
  .string()
  .trim()
  .regex(/^[a-zA-Z0-9._:/-]{1,100}$/)
const optionalSecret = z.preprocess(
  (value) => (typeof value === 'string' && value.trim() ? value.trim() : undefined),
  z.string().min(1).optional(),
)
const configSchema = z.object({
  provider: z.enum(['groq', 'openrouter']),
  groqApiKey: optionalSecret,
  groqModel: model.optional(),
  openRouterApiKey: optionalSecret,
  openRouterModel: model.optional(),
  allowedOrigin: origin,
  maxInputCharacters: z.coerce.number().int().min(1000).max(36000),
  maxOutputTokens: z.coerce.number().int().min(200).max(2000),
  dailyLimit: z.coerce.number().int().min(1).max(100),
  minIntervalSeconds: z.coerce.number().int().min(2).max(60),
})
export type TutorConfig = Omit<
  z.infer<typeof configSchema>,
  'groqApiKey' | 'groqModel' | 'openRouterApiKey' | 'openRouterModel'
> & {
  primary: TutorProviderConfig
  fallback: TutorProviderConfig | null
}

export function parseTutorConfig(env: Env): TutorConfig | null {
  const parsed = configSchema.safeParse({
    provider: env('AI_TUTOR_PROVIDER') ?? 'openrouter',
    groqApiKey: env('GROQ_API_KEY'),
    groqModel: env('GROQ_MODEL'),
    openRouterApiKey: env('AI_TUTOR_API_KEY'),
    openRouterModel: env('AI_TUTOR_MODEL'),
    allowedOrigin: env('AI_TUTOR_ALLOWED_ORIGIN'),
    maxInputCharacters: env('AI_TUTOR_MAX_INPUT_CHARACTERS') ?? 24000,
    maxOutputTokens: env('AI_TUTOR_MAX_OUTPUT_TOKENS') ?? 1600,
    dailyLimit: env('AI_TUTOR_DAILY_LIMIT') ?? 20,
    minIntervalSeconds: env('AI_TUTOR_MIN_INTERVAL_SECONDS') ?? 3,
  })
  // Invalid values fail closed rather than silently enabling more expensive defaults.
  if (!parsed.success) return null
  const value = parsed.data
  const groq =
    value.groqApiKey && value.groqModel
      ? { name: 'groq' as const, apiKey: value.groqApiKey, model: value.groqModel }
      : null
  const openRouter =
    value.openRouterApiKey && value.openRouterModel
      ? {
          name: 'openrouter' as const,
          apiKey: value.openRouterApiKey,
          model: value.openRouterModel,
        }
      : null
  const primary = value.provider === 'groq' ? groq : openRouter
  if (!primary) return null
  if (value.provider === 'groq' && !openRouter) return null
  return {
    provider: value.provider,
    allowedOrigin: value.allowedOrigin,
    maxInputCharacters: value.maxInputCharacters,
    maxOutputTokens: value.maxOutputTokens,
    dailyLimit: value.dailyLimit,
    minIntervalSeconds: value.minIntervalSeconds,
    primary,
    fallback: primary.name === 'groq' ? openRouter : null,
  }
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
