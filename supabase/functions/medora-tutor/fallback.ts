import { TutorFailure } from './errors.ts'
import type { ProviderOutput } from './provider.ts'

export type ProviderAttempt<T> = {
  name: string
  run: (timeoutMs: number) => Promise<{ output: ProviderOutput; result: T }>
}

export const providerAttemptTimeoutMs = 18_000
export const providerBudgetMs = 30_000

function canFallback(cause: unknown) {
  return (
    cause instanceof TutorFailure &&
    ['TIMEOUT', 'PROVIDER_BUSY', 'PROVIDER_UNAVAILABLE', 'MALFORMED_RESPONSE'].includes(
      cause.code,
    )
  )
}

export async function runWithProviderFallback<T>({
  attempts,
  signal,
  totalTimeoutMs = providerBudgetMs,
}: {
  attempts: ProviderAttempt<T>[]
  signal: AbortSignal
  totalTimeoutMs?: number
}) {
  const deadline = Date.now() + totalTimeoutMs
  let lastFailure: unknown = new TutorFailure('PROVIDER_UNAVAILABLE')

  for (const [index, attempt] of attempts.entries()) {
    if (signal.aborted) throw new TutorFailure('CANCELLED')
    const remainingMs = deadline - Date.now()
    if (remainingMs <= 0) throw new TutorFailure('TIMEOUT')
    const timeoutMs = Math.min(providerAttemptTimeoutMs, remainingMs)
    const startedAt = Date.now()
    try {
      const result = await attempt.run(timeoutMs)
      console.info('[medora-tutor] provider attempt succeeded', {
        provider: attempt.name,
        elapsedMs: Date.now() - startedAt,
      })
      return { ...result, provider: attempt.name }
    } catch (cause) {
      lastFailure = cause
      const code = cause instanceof TutorFailure ? cause.code : 'UNKNOWN'
      console.warn('[medora-tutor] provider attempt failed', {
        provider: attempt.name,
        code,
        elapsedMs: Date.now() - startedAt,
      })
      if (index === attempts.length - 1 || signal.aborted || !canFallback(cause))
        throw cause
    }
  }

  throw lastFailure
}
