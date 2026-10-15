import { describe, expect, it, vi } from 'vitest'

import { parseTutorConfig } from '../../supabase/functions/medora-tutor/config'
import { TutorFailure } from '../../supabase/functions/medora-tutor/errors'
import {
  createOpenRouterProvider,
  generateWithTimeout,
} from '../../supabase/functions/medora-tutor/provider'
import { finishTutorUsage } from '../../supabase/functions/medora-tutor/runtime'

const config = {
  apiKey: 'server-only-key',
  model: 'configured-model',
}

describe('tutor provider boundary', () => {
  it('fails closed for missing or unsafe server configuration', () => {
    expect(parseTutorConfig(() => undefined)).toBeNull()
    expect(
      parseTutorConfig(
        (name) =>
          ({
            AI_TUTOR_PROVIDER: 'openrouter',
            AI_TUTOR_API_KEY: 'key',
            AI_TUTOR_MODEL: 'model',
            AI_TUTOR_ALLOWED_ORIGIN: 'https://study.example',
          })[name],
      ),
    ).not.toBeNull()
    expect(
      parseTutorConfig(
        (name) =>
          ({
            AI_TUTOR_PROVIDER: 'openrouter',
            AI_TUTOR_API_KEY: 'key',
            AI_TUTOR_MODEL: 'model',
            AI_TUTOR_ALLOWED_ORIGIN: 'https://study.example/path',
          })[name],
      ),
    ).toBeNull()
  })

  it('uses only the fixed provider endpoint and validates a complete response', async () => {
    const fetcher = vi.fn<typeof fetch>().mockResolvedValue(
      new Response(
        JSON.stringify({
          choices: [
            {
              finish_reason: 'stop',
              message: { content: 'Academic answer.' },
            },
          ],
          usage: { prompt_tokens: 10, completion_tokens: 4 },
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } },
      ),
    )
    const result = await createOpenRouterProvider(config, fetcher).generate({
      messages: [{ role: 'user', content: 'Explain physiology.' }],
      json: false,
      maxOutputTokens: 300,
      signal: new AbortController().signal,
    })
    expect(result).toEqual({
      text: 'Academic answer.',
      inputTokens: 10,
      outputTokens: 4,
    })
    expect(fetcher).toHaveBeenCalledWith(
      'https://openrouter.ai/api/v1/chat/completions',
      expect.objectContaining({ redirect: 'error' }),
    )
    const init = fetcher.mock.calls[0]?.[1]
    expect(String(init?.headers)).not.toContain('server-only-key')
    expect(JSON.parse(String(init?.body))).toMatchObject({
      model: 'configured-model',
      store: false,
    })
  })

  it('accepts successful responses when usage is omitted and rejects rate limits safely', async () => {
    const successful = vi.fn<typeof fetch>().mockResolvedValue(
      new Response(
        JSON.stringify({
          choices: [{ finish_reason: 'stop', message: { content: 'Answer.' } }],
        }),
        { status: 200 },
      ),
    )
    await expect(
      createOpenRouterProvider(config, successful).generate({
        messages: [],
        json: false,
        maxOutputTokens: 300,
        signal: new AbortController().signal,
      }),
    ).resolves.toMatchObject({ text: 'Answer.', inputTokens: 0, outputTokens: 0 })

    const rateLimited = vi
      .fn<typeof fetch>()
      .mockResolvedValue(new Response('', { status: 429 }))
    await expect(
      createOpenRouterProvider(config, rateLimited).generate({
        messages: [],
        json: false,
        maxOutputTokens: 300,
        signal: new AbortController().signal,
      }),
    ).rejects.toMatchObject({ code: 'PROVIDER_BUSY' })
  })

  it('rejects a completion without an explicit normal finish reason', async () => {
    const fetcher = vi.fn<typeof fetch>().mockResolvedValue(
      new Response(
        JSON.stringify({
          choices: [{ finish_reason: null, message: { content: 'Incomplete.' } }],
        }),
        { status: 200 },
      ),
    )
    await expect(
      createOpenRouterProvider(config, fetcher).generate({
        messages: [],
        json: false,
        maxOutputTokens: 300,
        signal: new AbortController().signal,
      }),
    ).rejects.toMatchObject({ code: 'MALFORMED_RESPONSE' })
  })

  it('classifies malformed, provider, timeout, and cancellation failures safely', async () => {
    const malformed = vi
      .fn<typeof fetch>()
      .mockResolvedValue(new Response(JSON.stringify({ choices: [] }), { status: 200 }))
    await expect(
      createOpenRouterProvider(config, malformed).generate({
        messages: [],
        json: false,
        maxOutputTokens: 300,
        signal: new AbortController().signal,
      }),
    ).rejects.toMatchObject({ code: 'MALFORMED_RESPONSE' })

    const upstreamFailure = vi
      .fn<typeof fetch>()
      .mockResolvedValue(new Response('', { status: 500 }))
    await expect(
      createOpenRouterProvider(config, upstreamFailure).generate({
        messages: [],
        json: false,
        maxOutputTokens: 300,
        signal: new AbortController().signal,
      }),
    ).rejects.toMatchObject({ code: 'PROVIDER_UNAVAILABLE' })

    const slowProvider = {
      supportsStreaming: false as const,
      generate: vi.fn(() => new Promise<never>(() => undefined)),
    }
    await expect(
      generateWithTimeout(
        slowProvider,
        { messages: [], json: false, maxOutputTokens: 300 },
        new AbortController().signal,
        5,
      ),
    ).rejects.toMatchObject({ code: 'TIMEOUT' })

    const controller = new AbortController()
    controller.abort()
    await expect(
      generateWithTimeout(
        slowProvider,
        { messages: [], json: false, maxOutputTokens: 300 },
        controller.signal,
        100,
      ),
    ).rejects.toMatchObject({ code: 'CANCELLED' })
    expect(new TutorFailure('PROVIDER_UNAVAILABLE').message).not.toContain(
      'server-only-key',
    )
  })

  it('cancels an in-flight provider without leaking the upstream operation', async () => {
    const requestController = new AbortController()
    let providerSignal: AbortSignal | undefined
    const provider = {
      supportsStreaming: false as const,
      generate: vi.fn(({ signal }: { signal: AbortSignal }) => {
        providerSignal = signal
        return new Promise<never>(() => undefined)
      }),
    }
    const result = generateWithTimeout(
      provider,
      { messages: [], json: false, maxOutputTokens: 300 },
      requestController.signal,
      1000,
    )
    requestController.abort()
    await expect(result).rejects.toMatchObject({ code: 'CANCELLED' })
    expect(providerSignal?.aborted).toBe(true)
  })

  it('maps an aborted provider response body to the public cancellation code', async () => {
    const controller = new AbortController()
    const fetcher = vi
      .fn<typeof fetch>()
      .mockResolvedValue(new Response(new ReadableStream(), { status: 200 }))
    const result = createOpenRouterProvider(config, fetcher).generate({
      messages: [],
      json: false,
      maxOutputTokens: 300,
      signal: controller.signal,
    })
    controller.abort()
    await expect(result).rejects.toMatchObject({ code: 'CANCELLED' })
  })

  it('classifies provider credential rejection separately from malformed output', async () => {
    const fetcher = vi
      .fn<typeof fetch>()
      .mockResolvedValue(new Response('', { status: 401 }))
    await expect(
      createOpenRouterProvider(config, fetcher).generate({
        messages: [],
        json: false,
        maxOutputTokens: 300,
        signal: new AbortController().signal,
      }),
    ).rejects.toMatchObject({ code: 'PROVIDER_AUTH' })
  })

  it('keeps usage finalization errors out of the caller response path', async () => {
    const rpc = vi.fn(() =>
      Promise.resolve().then(() => {
        throw new Error('provider or database diagnostic')
      }),
    )
    await expect(
      finishTutorUsage({ rpc }, 'user-id', 'request-id', 'failed', 0, 0, 0),
    ).resolves.toBeUndefined()
    expect(rpc).toHaveBeenCalledWith('finish_tutor_request', {
      target_user: 'user-id',
      target_request: 'request-id',
      outcome: 'failed',
      output_chars: 0,
      input_token_count: 0,
      output_token_count: 0,
    })
  })
})
