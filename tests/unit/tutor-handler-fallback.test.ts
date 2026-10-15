import { describe, expect, it, vi } from 'vitest'
import type { createClient } from '@supabase/supabase-js'

import { createTutorHandler } from '../../supabase/functions/medora-tutor/handler'

const userId = '11111111-1111-4111-8111-111111111111'

function makeEnv() {
  const values: Record<string, string> = {
    AI_TUTOR_PROVIDER: 'groq',
    GROQ_API_KEY: 'groq-secret',
    GROQ_MODEL: 'groq-model',
    AI_TUTOR_API_KEY: 'openrouter-secret',
    AI_TUTOR_MODEL: 'openrouter/free',
    AI_TUTOR_ALLOWED_ORIGIN: 'https://study.example',
    AI_TUTOR_MAX_INPUT_CHARACTERS: '24000',
    AI_TUTOR_MAX_OUTPUT_TOKENS: '1600',
    AI_TUTOR_DAILY_LIMIT: '20',
    AI_TUTOR_MIN_INTERVAL_SECONDS: '3',
    SUPABASE_URL: 'https://fqmngvqhakllosngfbkc.supabase.co',
    SUPABASE_ANON_KEY: 'anon-key',
    SUPABASE_SERVICE_ROLE_KEY: 'service-key',
  }
  return (key: string) => values[key]
}

function request(operation: 'chat' | 'flashcards' | 'practice_questions', count = 2) {
  return new Request('https://study.example/functions/v1/medora-tutor', {
    method: 'POST',
    headers: {
      Authorization: 'Bearer user-token',
      Origin: 'https://study.example',
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      requestId: '22222222-2222-4222-8222-222222222222',
      operation,
      message: 'Explain the cardiac cycle academically.',
      context: {
        subjectId: null,
        topicId: null,
        difficulty: 'first_year',
        format: operation === 'chat' ? 'detailed' : 'revision',
        questionCount: count,
        sourceText: '',
        sourceTitle: '',
        taskIds: [],
        deadline: null,
      },
      history: [],
    }),
  })
}

function fakeSupabaseClients() {
  const rpc = vi.fn(async (name: string) =>
    name === 'reserve_tutor_request'
      ? { data: 'accepted', error: null }
      : { data: null, error: null },
  )
  const service = { rpc }
  const user = {
    auth: {
      getUser: vi.fn(async () => ({ data: { user: { id: userId } }, error: null })),
    },
  }
  const createClientMock = vi.fn((_: string, key: string) =>
    key === 'service-key' ? service : user,
  )
  return {
    rpc,
    createClient: createClientMock as unknown as typeof createClient,
  }
}

describe('medora-tutor provider fallback handler', () => {
  it.each([429, 503])(
    'reserves and finalizes once when Groq returns %s and OpenRouter succeeds',
    async (groqStatus) => {
      const clients = fakeSupabaseClients()
      const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined)
      const info = vi.spyOn(console, 'info').mockImplementation(() => undefined)
      const fetcher = vi.fn<typeof fetch>(async (input) => {
        if (String(input).includes('groq'))
          return new Response('', { status: groqStatus })
        return new Response(
          JSON.stringify({
            choices: [
              {
                finish_reason: 'stop',
                message: { content: 'OpenRouter fallback explanation.' },
              },
            ],
          }),
          { status: 200 },
        )
      })
      try {
        const handler = createTutorHandler(makeEnv(), fetcher, {
          createClient: clients.createClient,
        })
        const response = await handler(request('chat'))
        expect(response.status).toBe(200)
        expect(await response.json()).toMatchObject({
          operation: 'chat',
          answer: 'OpenRouter fallback explanation.',
        })
        expect(clients.rpc).toHaveBeenCalledTimes(2)
        expect(clients.rpc.mock.calls[0]?.[0]).toBe('reserve_tutor_request')
        expect(clients.rpc.mock.calls[1]?.[0]).toBe('finish_tutor_request')
        expect(fetcher).toHaveBeenCalledTimes(2)
        const logs = JSON.stringify([...warn.mock.calls, ...info.mock.calls])
        expect(logs).not.toContain('groq-secret')
        expect(logs).not.toContain('OpenRouter fallback explanation.')
      } finally {
        warn.mockRestore()
        info.mockRestore()
      }
    },
  )

  it('falls back after a Groq network failure without reserving twice', async () => {
    const clients = fakeSupabaseClients()
    const fetcher = vi.fn<typeof fetch>(async (input) => {
      if (String(input).includes('groq')) throw new Error('network unavailable')
      return new Response(
        JSON.stringify({
          choices: [
            {
              finish_reason: 'stop',
              message: { content: 'Network fallback explanation.' },
            },
          ],
        }),
        { status: 200 },
      )
    })
    const handler = createTutorHandler(makeEnv(), fetcher, {
      createClient: clients.createClient,
    })
    const response = await handler(request('chat'))
    expect(response.status).toBe(200)
    expect((await response.json()).answer).toBe('Network fallback explanation.')
    expect(clients.rpc).toHaveBeenCalledTimes(2)
  })

  it('falls back when Groq returns the wrong flashcard count and preserves the exact contract', async () => {
    const clients = fakeSupabaseClients()
    let groq = true
    const fetcher = vi.fn<typeof fetch>(async () => {
      const cards = groq
        ? [{ front: 'One', back: 'Answer' }]
        : [
            { front: 'One', back: 'Answer' },
            { front: 'Two', back: 'Answer' },
          ]
      groq = false
      return new Response(
        JSON.stringify({
          choices: [
            {
              finish_reason: 'stop',
              message: { content: JSON.stringify({ cards }) },
            },
          ],
        }),
        { status: 200 },
      )
    })
    const handler = createTutorHandler(makeEnv(), fetcher, {
      createClient: clients.createClient,
    })
    const response = await handler(request('flashcards', 2))
    expect(response.status).toBe(200)
    const payload = await response.json()
    expect(payload.operation).toBe('flashcards')
    expect(payload.cards).toHaveLength(2)
    expect(clients.rpc).toHaveBeenCalledTimes(2)
  })

  it('does not fall back on a provider authentication error', async () => {
    const clients = fakeSupabaseClients()
    const fetcher = vi
      .fn<typeof fetch>()
      .mockResolvedValue(new Response('', { status: 401 }))
    const handler = createTutorHandler(makeEnv(), fetcher, {
      createClient: clients.createClient,
    })
    const response = await handler(request('chat'))
    expect(response.status).toBe(503)
    expect(await response.json()).toMatchObject({ code: 'PROVIDER_AUTH' })
    expect(fetcher).toHaveBeenCalledTimes(1)
    expect(clients.rpc).toHaveBeenCalledTimes(2)
  })
})
