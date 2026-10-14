import { describe, expect, it } from 'vitest'

import {
  cardStatus,
  isNewCard,
  normalizeTags,
} from '../../src/features/flashcards/format'
import {
  calculateNextReview,
  isReviewDue,
  schedulerBounds,
} from '../../src/features/flashcards/scheduler'
import {
  isAnswerCorrect,
  scoreQuestions,
  validateQuestion,
} from '../../src/features/quizzes/scoring'
import type { QuizQuestion } from '../../src/types/database'

const base = { repetition: 0, easeFactor: 2.5, intervalDays: 0, dueDate: '2026-01-01' }

describe('educational spaced repetition', () => {
  it.each([
    ['again', 0, 1],
    ['hard', 1, 1],
    ['good', 1, 1],
    ['easy', 1, 4],
  ] as const)(
    'calculates the first %s review predictably',
    (rating, repetition, intervalDays) => {
      const result = calculateNextReview(base, rating, '2026-01-01')
      expect(result.repetition).toBe(repetition)
      expect(result.intervalDays).toBe(intervalDays)
    },
  )

  it('advances good reviews, bounds ease, and uses calendar dates', () => {
    const result = calculateNextReview(
      { repetition: 10, easeFactor: 9, intervalDays: 100, dueDate: '2026-01-01' },
      'good',
      '2026-01-01',
    )
    expect(result.easeFactor).toBe(schedulerBounds.maxEase)
    expect(result.intervalDays).toBeLessThanOrEqual(schedulerBounds.maxInterval)
    expect(result.dueDate).toBe('2026-12-17')
    expect(isReviewDue('2026-01-01', '2026-01-02')).toBe(true)
  })
})

describe('flashcard status and safe tags', () => {
  it('normalizes tags and distinguishes new and due cards', () => {
    expect(normalizeTags(' Anatomy, nerves, anatomy, ')).toEqual(['anatomy', 'nerves'])
    expect(isNewCard({ repetition: 0, last_reviewed_at: null })).toBe(true)
    expect(
      cardStatus(
        { repetition: 0, last_reviewed_at: null, next_review_date: '2026-01-01' },
        '2026-01-01',
      ),
    ).toBe('new')
    expect(
      cardStatus(
        {
          repetition: 1,
          last_reviewed_at: '2026-01-01',
          next_review_date: '2026-01-01',
        },
        '2026-01-01',
      ),
    ).toBe('due')
  })
})

function question(overrides: Partial<QuizQuestion> = {}): QuizQuestion {
  return {
    id: '00000000-0000-4000-8000-000000000001',
    user_id: '00000000-0000-4000-8000-000000000002',
    quiz_id: '00000000-0000-4000-8000-000000000003',
    topic_id: null,
    question_type: 'single_choice',
    prompt: 'Prompt',
    options: ['A', 'B'],
    correct_index: 0,
    correct_indices: [0],
    explanation: '',
    marks: 2,
    position: 0,
    created_at: '',
    updated_at: '',
    ...overrides,
  }
}

describe('quiz validation and scoring', () => {
  it('scores single choice, true/false, multi-select, and unanswered questions deterministically', () => {
    expect(isAnswerCorrect(question(), [0])).toBe(true)
    expect(
      isAnswerCorrect(
        question({
          question_type: 'multiple_select',
          options: ['A', 'B', 'C'],
          correct_indices: [0, 2],
        }),
        [2, 0],
      ),
    ).toBe(true)
    expect(
      isAnswerCorrect(
        question({ question_type: 'true_false', options: ['True', 'False'] }),
        [],
      ),
    ).toBe(false)
    const result = scoreQuestions(
      [question(), question({ id: '00000000-0000-4000-8000-000000000004', marks: 1 })],
      new Map([['00000000-0000-4000-8000-000000000001', [0]]]),
    )
    expect(result).toMatchObject({ score: 2, maxScore: 3, percentage: 2 / 3 })
  })

  it('rejects insufficient question definitions', () => {
    expect(validateQuestion('true_false', 'Prompt', ['True'], [0])).toBe(false)
    expect(validateQuestion('single_choice', 'Prompt', ['A', 'B'], [0])).toBe(true)
    expect(validateQuestion('multiple_select', 'Prompt', ['A', 'B'], [0, 1])).toBe(true)
  })
})
