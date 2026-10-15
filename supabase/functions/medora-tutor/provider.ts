import { z } from 'zod'
import type { TutorProviderConfig } from './config.ts'
import { TutorFailure } from './errors.ts'

export type ProviderMessage = { role: 'system' | 'user' | 'assistant'; content: string }
export type ProviderOutput = { text: string; inputTokens: number; outputTokens: number }
export interface TutorProvider {
  readonly supportsStreaming: false
  generate(input: {
    messages: ProviderMessage[]
    json: boolean
    maxOutputTokens: number
    signal: AbortSignal
  }): Promise<ProviderOutput>
}

// Read incrementally so malformed/oversized JSON cannot exhaust function memory.
export async function readLimitedJson(
  response: Response | Request,
  maxBytes: number,
  signal?: AbortSignal,
): Promise<unknown> {
  if (signal?.aborted) {
    void response.body?.cancel().catch(() => undefined)
    throw new TutorFailure('CANCELLED')
  }
  if (!response.body) throw new TutorFailure('INVALID_REQUEST')
  const reader = response.body.getReader()
  let size = 0
  let raw = ''
  const decoder = new TextDecoder()
  let abort = () => undefined as void
  const cancelled = new Promise<never>((_, reject) => {
    abort = () => reject(new TutorFailure('CANCELLED'))
    signal?.addEventListener('abort', abort, { once: true })
    if (signal?.aborted) abort()
  })
  try {
    for (;;) {
      const { done, value } = await Promise.race([cancelled, reader.read()])
      if (done) break
      size += value.byteLength
      if (size > maxBytes) throw new TutorFailure('INVALID_REQUEST')
      raw += decoder.decode(value, { stream: true })
    }
    return JSON.parse(raw + decoder.decode()) as unknown
  } finally {
    signal?.removeEventListener('abort', abort)
    // A broken stream's cancel hook can reject or never settle. Cleanup must
    // not delay the public failure or the provider timeout/cancellation path.
    void reader.cancel().catch(() => undefined)
    reader.releaseLock()
  }
}

const completionSchema = z.object({
  choices: z
    .array(
      z.object({
        finish_reason: z.string().nullable().optional(),
        message: z.object({
          content: z.string().trim().max(20000).nullable().optional(),
          refusal: z.string().trim().max(20000).nullable().optional(),
        }),
      }),
    )
    .length(1),
  usage: z
    .object({
      prompt_tokens: z.number().int().min(0).max(100000).optional(),
      completion_tokens: z.number().int().min(0).max(100000).optional(),
    })
    .optional(),
})

// One adapter, one fixed documented endpoint. No upstream URL or key from the browser.
// Streaming is deliberately disabled so the whole answer can be validated before display.
function createOpenAICompatibleProvider(
  config: TutorProviderConfig,
  fetcher: typeof fetch = fetch,
): TutorProvider {
  const endpoint =
    config.name === 'groq'
      ? 'https://api.groq.com/openai/v1/chat/completions'
      : 'https://openrouter.ai/api/v1/chat/completions'
  return {
    supportsStreaming: false,
    async generate(input) {
      try {
        if (input.signal.aborted) throw new TutorFailure('CANCELLED')
        const response = await fetcher(endpoint, {
          method: 'POST',
          redirect: 'error',
          signal: input.signal,
          headers: {
            Authorization: `Bearer ${config.apiKey}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            model: config.model,
            messages: input.messages,
            ...(config.name === 'groq'
              ? { max_completion_tokens: input.maxOutputTokens }
              : { max_tokens: input.maxOutputTokens, store: false }),
            stream: false,
            n: 1,
            ...(input.json ? { response_format: { type: 'json_object' } } : {}),
          }),
        })
        if (!response.ok) {
          console.warn('[medora-tutor] upstream response rejected', {
            provider: config.name,
            status: response.status,
            model: config.model,
          })
          void response.body?.cancel().catch(() => undefined)
          if (response.status === 401 || response.status === 403)
            throw new TutorFailure('PROVIDER_AUTH')
          if (response.status === 408 || response.status === 429)
            throw new TutorFailure('PROVIDER_BUSY')
          if (response.status >= 500) throw new TutorFailure('PROVIDER_UNAVAILABLE')
          throw new TutorFailure('PROVIDER_REQUEST_REJECTED')
        }
        let parsed
        try {
          parsed = completionSchema.parse(
            await readLimitedJson(response, 128000, input.signal),
          )
        } catch {
          throw new TutorFailure('MALFORMED_RESPONSE')
        }
        const choice = parsed.choices[0]

        if (choice.message.refusal) {
          throw new TutorFailure('EDUCATIONAL_BOUNDARY')
        }

        // Non-streaming completions must terminate normally. A null or
        // provider-specific finish reason is not a complete tutor answer.
        if (choice.finish_reason !== 'stop') {
          throw new TutorFailure('MALFORMED_RESPONSE')
        }

        const content = choice.message.content

        if (!content) {
          throw new TutorFailure('MALFORMED_RESPONSE')
        }

        if (input.signal.aborted) {
          throw new TutorFailure('CANCELLED')
        }

        return {
          text: content,
          inputTokens: parsed.usage?.prompt_tokens ?? 0,
          outputTokens: parsed.usage?.completion_tokens ?? 0,
        }
      } catch (cause) {
        if (input.signal.aborted) throw new TutorFailure('CANCELLED')
        if (cause instanceof TutorFailure) throw cause
        console.warn('[medora-tutor] upstream request failed', {
          kind: cause instanceof Error ? cause.name : 'unknown',
          provider: config.name,
        })
        throw new TutorFailure('PROVIDER_UNAVAILABLE')
      }
    },
  }
}

export function createGroqProvider(
  config: TutorProviderConfig,
  fetcher: typeof fetch = fetch,
) {
  return createOpenAICompatibleProvider(config, fetcher)
}

export function createOpenRouterProvider(
  config: TutorProviderConfig,
  fetcher: typeof fetch = fetch,
) {
  return createOpenAICompatibleProvider(config, fetcher)
}

export async function generateWithTimeout(
  provider: TutorProvider,
  input: Omit<Parameters<TutorProvider['generate']>[0], 'signal'>,
  signal: AbortSignal,
  // Keep this below the Edge Function/platform deadline and the 60-second
  // reservation lease. Authentication, context reads, and accounting happen
  // outside this timer, so a longer value can turn a provider timeout into an
  // unstructured platform 504.
  timeoutMs = 18000,
) {
  if (signal.aborted) throw new TutorFailure('CANCELLED')
  const controller = new AbortController()
  let timer: ReturnType<typeof setTimeout> | undefined
  let abort: () => void = () => undefined
  const cancelled = new Promise<never>((_, reject) => {
    abort = () => {
      reject(new TutorFailure('CANCELLED'))
      controller.abort()
    }
    signal.addEventListener('abort', abort, { once: true })
    // Abort can happen between the initial check and listener registration.
    if (signal.aborted) {
      abort()
      return
    }
    timer = setTimeout(() => {
      reject(new TutorFailure('TIMEOUT'))
      controller.abort()
    }, timeoutMs)
  })
  try {
    return await Promise.race([
      cancelled,
      ...(controller.signal.aborted
        ? []
        : [provider.generate({ ...input, signal: controller.signal })]),
    ])
  } finally {
    clearTimeout(timer)
    signal.removeEventListener('abort', abort)
    controller.abort()
  }
}
