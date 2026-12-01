import { describe, expect, it } from 'vitest'

import { TutorFailure } from '../../supabase/functions/medora-tutor/errors'
import { createTutorHandler } from '../../supabase/functions/medora-tutor/handler'
import { systemInstruction } from '../../supabase/functions/medora-tutor/prompts'
import {
  parseTutorResult,
  reservationFailure,
  tutorFailureResponse,
} from '../../supabase/functions/medora-tutor/runtime'

const request = {
  requestId: '11111111-1111-4111-8111-111111111111',
  operation: 'practice_questions' as const,
  message: 'Explain the topic.',
  context: {
    subjectId: null,
    topicId: null,
    difficulty: 'first_year' as const,
    format: 'concise' as const,
    questionCount: 1,
    sourceText: '',
    sourceTitle: '',
    taskIds: [],
    deadline: null,
  },
  history: [],
}

const flashcardRequest = {
  ...request,
  operation: 'flashcards' as const,
}

describe('tutor runtime boundaries', () => {
  it('uses clear English as the default tutor language while keeping Russian optional', () => {
    expect(systemInstruction).toContain('Reply in clear academic English by default')
    expect(systemInstruction).toContain(
      'Do not add Russian translations unless requested',
    )
    expect(systemInstruction).toContain('Default to first-year General Medicine level')
  })

  it('accepts only validated generated artifacts and rejects non-object JSON', () => {
    expect(
      parseTutorResult(
        request,
        '```json\n{"questions":[{"prompt":"Q","options":["A","B"],"correctIndex":0,"explanation":"Why."}]}\n```',
      ),
    ).toMatchObject({ operation: 'practice_questions' })
    expect(() => parseTutorResult(request, '[]')).toThrowError()
    expect(() =>
      parseTutorResult(
        request,
        '{"questions":[{"prompt":"Q1","options":["A","B"],"correctIndex":0,"explanation":"Why."},{"prompt":"Q2","options":["A","B"],"correctIndex":1,"explanation":"Why."}]}',
      ),
    ).toThrowError()
  })

  it('requires the exact requested number of valid flashcards', () => {
    expect(
      parseTutorResult(
        flashcardRequest,
        '{"cards":[{"front":"What is preload?","back":"The ventricular filling load."}]}',
      ),
    ).toMatchObject({ operation: 'flashcards' })
    expect(() =>
      parseTutorResult(
        { ...flashcardRequest, context: { ...request.context, questionCount: 2 } },
        '{"cards":[{"front":"Q","back":"A"}]}',
      ),
    ).toThrowError()
    expect(() =>
      parseTutorResult(flashcardRequest, '{"cards":[{"front":"","back":"Answer"}]}'),
    ).toThrowError()
  })

  it('returns a stable public error without serializing provider diagnostics', async () => {
    const response = tutorFailureResponse(
      'PROVIDER_UNAVAILABLE',
      'https://study.example',
      'https://study.example',
    )
    const body = await response.json()
    expect(body).toEqual({
      error: 'The configured provider could not answer. Try again later.',
      code: 'PROVIDER_UNAVAILABLE',
      retryable: true,
    })
    expect(JSON.stringify(body)).not.toContain('provider or database diagnostic')
    expect(new TutorFailure('PROVIDER_UNAVAILABLE').message).not.toContain('diagnostic')
  })

  it('fails closed at the actual request handler when server configuration is absent', async () => {
    const handler = createTutorHandler(() => undefined)
    const response = await handler(
      new Request('https://study.example/functions/v1/medora-tutor', {
        method: 'POST',
      }),
    )
    expect(response.status).toBe(503)
    expect(await response.json()).toMatchObject({ code: 'TUTOR_UNAVAILABLE' })
  })

  it('accepts only the quota RPC success value', () => {
    expect(reservationFailure('accepted')).toBeNull()
    expect(reservationFailure('unexpected-provider-code')).toBe('QUOTA_UNAVAILABLE')
  })
})
