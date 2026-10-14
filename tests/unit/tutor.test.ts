import { describe, expect, it } from 'vitest'

import {
  draftFlashcardsSchema,
  practiceQuestionsSchema,
  tutorRequestSchema,
  tutorResultSchema,
} from '../../src/features/tutor/contracts'
import { classifyTutorInput } from '../../src/features/tutor/safety'
import { requestTutor, TutorRequestError } from '../../src/lib/data/tutor'

const baseRequest = {
  requestId: '11111111-1111-4111-8111-111111111111',
  operation: 'chat' as const,
  message: 'Explain the cardiac cycle.',
  context: {
    subjectId: null,
    topicId: null,
    difficulty: 'first_year' as const,
    format: 'detailed' as const,
    questionCount: 4,
    sourceText: '',
    sourceTitle: '',
    taskIds: [],
    deadline: null,
  },
  history: [],
}

describe('tutor contracts and safety', () => {
  it('accepts bounded requests and rejects oversized or incomplete context', () => {
    expect(tutorRequestSchema.parse(baseRequest).message).toBe(
      'Explain the cardiac cycle.',
    )
    expect(() => tutorRequestSchema.parse({ ...baseRequest, message: '' })).toThrow()
    expect(() =>
      tutorRequestSchema.parse({
        ...baseRequest,
        context: { ...baseRequest.context, sourceText: 'x'.repeat(12001) },
      }),
    ).toThrow()
    expect(() =>
      tutorRequestSchema.parse({
        ...baseRequest,
        operation: 'revision_plan',
        context: { ...baseRequest.context, deadline: null },
      }),
    ).toThrow()
  })

  it('blocks clinical decisions and identifying data while allowing academic study', () => {
    expect(
      classifyTutorInput('Explain the difference between systole and diastole.')
        .allowed,
    ).toBe(true)
    expect(
      classifyTutorInput('My patient needs a dose of this medicine.').allowed,
    ).toBe(false)
    const identifying = classifyTutorInput('Patient email is learner@example.com.')
    expect(identifying.allowed ? null : identifying.kind).toBe('identifying')
  })

  it('requires complete validated generated artifacts', () => {
    expect(
      practiceQuestionsSchema.safeParse({
        questions: [
          {
            prompt: 'Q?',
            options: ['A', 'B'],
            correctIndex: 0,
            explanation: 'Because.',
          },
        ],
      }).success,
    ).toBe(true)
    expect(
      practiceQuestionsSchema.safeParse({
        questions: [
          { prompt: 'Q?', options: ['A', 'B'], correctIndex: 4, explanation: 'No.' },
        ],
      }).success,
    ).toBe(false)
    expect(
      draftFlashcardsSchema.safeParse({ cards: [{ front: 'Prompt', back: 'Answer' }] })
        .success,
    ).toBe(true)
    expect(
      tutorResultSchema.safeParse({
        operation: 'chat',
        answer: 'Answer',
        sourceLabel: 'General model knowledge.',
      }).success,
    ).toBe(true)
    expect(
      tutorResultSchema.safeParse({
        operation: 'flashcards',
        cards: [{ front: 'x' }],
        sourceLabel: 'Draft',
      }).success,
    ).toBe(false)
  })

  it('fails closed when the browser has no configured Supabase client', async () => {
    await expect(requestTutor(baseRequest)).rejects.toMatchObject({
      code: 'TUTOR_UNAVAILABLE',
    })
    expect(new TutorRequestError('safe', 'TUTOR_UNAVAILABLE').message).toBe('safe')
  })
})
