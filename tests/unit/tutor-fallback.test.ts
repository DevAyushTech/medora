import { describe, expect, it, vi } from 'vitest'

import { runWithProviderFallback } from '../../supabase/functions/medora-tutor/fallback'
import { TutorFailure } from '../../supabase/functions/medora-tutor/errors'

const output = { text: 'provider output', inputTokens: 10, outputTokens: 5 }

describe('tutor provider fallback', () => {
  it('returns the Groq result without invoking OpenRouter', async () => {
    const groq = vi.fn().mockResolvedValue({ output, result: { answer: 'Groq' } })
    const openRouter = vi.fn()

    const result = await runWithProviderFallback({
      attempts: [
        { name: 'groq', run: groq },
        { name: 'openrouter', run: openRouter },
      ],
      signal: new AbortController().signal,
    })

    expect(result).toMatchObject({ provider: 'groq', result: { answer: 'Groq' } })
    expect(groq).toHaveBeenCalledTimes(1)
    expect(openRouter).not.toHaveBeenCalled()
  })

  it.each(['TIMEOUT', 'PROVIDER_BUSY', 'PROVIDER_UNAVAILABLE'] as const)(
    'falls back after a retryable %s failure',
    async (code) => {
      const groq = vi.fn().mockRejectedValue(new TutorFailure(code))
      const openRouter = vi
        .fn()
        .mockResolvedValue({ output, result: { answer: 'Fallback' } })

      const result = await runWithProviderFallback({
        attempts: [
          { name: 'groq', run: groq },
          { name: 'openrouter', run: openRouter },
        ],
        signal: new AbortController().signal,
      })

      expect(result).toMatchObject({
        provider: 'openrouter',
        result: { answer: 'Fallback' },
      })
      expect(groq).toHaveBeenCalledTimes(1)
      expect(openRouter).toHaveBeenCalledTimes(1)
    },
  )

  it('falls back after a malformed provider result but never after auth or input failures', async () => {
    const fallback = vi.fn().mockResolvedValue({ output, result: { answer: 'safe' } })
    await expect(
      runWithProviderFallback({
        attempts: [
          {
            name: 'groq',
            run: vi.fn().mockRejectedValue(new TutorFailure('MALFORMED_RESPONSE')),
          },
          { name: 'openrouter', run: fallback },
        ],
        signal: new AbortController().signal,
      }),
    ).resolves.toMatchObject({ provider: 'openrouter' })

    for (const code of ['PROVIDER_AUTH', 'PROVIDER_REQUEST_REJECTED'] as const) {
      fallback.mockClear()
      await expect(
        runWithProviderFallback({
          attempts: [
            { name: 'groq', run: vi.fn().mockRejectedValue(new TutorFailure(code)) },
            { name: 'openrouter', run: fallback },
          ],
          signal: new AbortController().signal,
        }),
      ).rejects.toMatchObject({ code })
      expect(fallback).not.toHaveBeenCalled()
    }
  })

  it('does not fallback after caller cancellation', async () => {
    const controller = new AbortController()
    controller.abort()
    const openRouter = vi.fn()
    await expect(
      runWithProviderFallback({
        attempts: [
          { name: 'groq', run: vi.fn() },
          { name: 'openrouter', run: openRouter },
        ],
        signal: controller.signal,
      }),
    ).rejects.toMatchObject({ code: 'CANCELLED' })
    expect(openRouter).not.toHaveBeenCalled()
  })

  it('returns a safe failure when both providers fail', async () => {
    const openRouter = vi
      .fn()
      .mockRejectedValue(new TutorFailure('PROVIDER_UNAVAILABLE'))
    await expect(
      runWithProviderFallback({
        attempts: [
          {
            name: 'groq',
            run: vi.fn().mockRejectedValue(new TutorFailure('PROVIDER_BUSY')),
          },
          { name: 'openrouter', run: openRouter },
        ],
        signal: new AbortController().signal,
      }),
    ).rejects.toMatchObject({ code: 'PROVIDER_UNAVAILABLE' })
  })
})
