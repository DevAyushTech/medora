import { z } from 'zod'
import type { TutorConfig } from './config.ts'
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
        finish_reason: z.literal('stop'),
        message: z.object({
          content: z.string().trim().max(20000).nullable(),
          refusal: z.string().trim().max(20000).nullable().optional(),
        }),
      }),
    )
    .length(1),
  usage: z.object({
    prompt_tokens: z.number().int().min(0).max(100000),
    completion_tokens: z.number().int().min(0).max(100000),
  }),
})

// One adapter, one fixed documented endpoint. No upstream URL or key from the browser.
// Streaming is deliberately disabled so the whole answer can be validated before display.
export function createOpenAIProvider(
  config: Pick<TutorConfig, 'apiKey' | 'model'>,
  fetcher: typeof fetch = fetch,
): TutorProvider {
  return {
    supportsStreaming: false,
    async generate(input) {
      try {
        if (input.signal.aborted) throw new TutorFailure('CANCELLED')
        const response = await fetcher('https://api.openai.com/v1/chat/completions', {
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
            max_completion_tokens: input.maxOutputTokens,
            store: false,
            stream: false,
            n: 1,
            ...(input.json ? { response_format: { type: 'json_object' } } : {}),
          }),
        })
        if (!response.ok) {
          void response.body?.cancel().catch(() => undefined)
          throw new TutorFailure(
            response.status === 429 ? 'PROVIDER_BUSY' : 'PROVIDER_UNAVAILABLE',
          )
        }
        let parsed
        try {
          parsed = completionSchema.parse(
            await readLimitedJson(response, 128000, input.signal),
          )
        } catch {
          throw new TutorFailure('MALFORMED_RESPONSE')
        }
        if (parsed.choices[0].message.refusal)
          throw new TutorFailure('EDUCATIONAL_BOUNDARY')
        if (!parsed.choices[0].message.content)
          throw new TutorFailure('MALFORMED_RESPONSE')
        if (input.signal.aborted) throw new TutorFailure('CANCELLED')
        return {
          text: parsed.choices[0].message.content,
          inputTokens: parsed.usage.prompt_tokens,
          outputTokens: parsed.usage.completion_tokens,
        }
      } catch (cause) {
        if (input.signal.aborted) throw new TutorFailure('CANCELLED')
        if (cause instanceof TutorFailure) throw cause
        throw new TutorFailure('PROVIDER_UNAVAILABLE')
      }
    },
  }
}

export async function generateWithTimeout(
  provider: TutorProvider,
  input: Omit<Parameters<TutorProvider['generate']>[0], 'signal'>,
  signal: AbortSignal,
  timeoutMs = 20000,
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
