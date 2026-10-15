import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { MemoryRouter } from 'react-router-dom'

const {
  ids,
  requestTutor,
  TutorRequestError,
  listFlashcards,
  createFlashcard,
  updateFlashcard,
  deleteFlashcard,
  toggleFlashcardFlag,
  listQuizzes,
  createQuiz,
  createQuestion,
  deleteQuiz,
  duplicateQuiz,
  workspace,
} = vi.hoisted(() => {
  const ids = {
    user: '11111111-1111-4111-8111-111111111111',
    anatomy: '22222222-2222-4222-8222-222222222222',
    physiology: '33333333-3333-4333-8333-333333333333',
    upperLimb: '44444444-4444-4444-8444-444444444444',
    savedCard: '55555555-5555-4555-8555-555555555555',
    savedQuiz: '66666666-6666-4666-8666-666666666666',
  }
  class MockTutorRequestError extends Error {
    code: string
    retryable: boolean

    constructor(message: string, code = 'TUTOR_REQUEST_FAILED', retryable = false) {
      super(message)
      this.code = code
      this.retryable = retryable
    }
  }

  return {
    ids,
    requestTutor: vi.fn(),
    TutorRequestError: MockTutorRequestError,
    listFlashcards: vi.fn(),
    createFlashcard: vi.fn(),
    updateFlashcard: vi.fn(),
    deleteFlashcard: vi.fn(),
    toggleFlashcardFlag: vi.fn(),
    listQuizzes: vi.fn(),
    createQuiz: vi.fn(),
    createQuestion: vi.fn(),
    deleteQuiz: vi.fn(),
    duplicateQuiz: vi.fn(),
    workspace: {
      data: {
        profile: { id: ids.user, display_name: '' },
        preferences: { timezone: 'UTC', date_format: 'long', week_start: 1 },
        subjects: [
          {
            id: ids.anatomy,
            user_id: ids.user,
            name: 'Anatomy',
            description: '',
            color: 'sage',
            position: 0,
            archived: false,
            exam_date: null,
            created_at: '',
            updated_at: '',
          },
          {
            id: ids.physiology,
            user_id: ids.user,
            name: 'Physiology',
            description: '',
            color: 'teal',
            position: 1,
            archived: false,
            exam_date: null,
            created_at: '',
            updated_at: '',
          },
        ],
        topics: [
          {
            id: ids.upperLimb,
            user_id: ids.user,
            subject_id: ids.anatomy,
            title: 'Upper limb',
            position: 0,
            confidence: 0,
            revision_days: 7,
            archived: false,
            status: 'not_started',
            created_at: '',
            updated_at: '',
          },
        ],
        tasks: [],
      },
      error: '',
      reload: vi.fn(),
      status: 'ready',
    },
  }
})

vi.mock('../../src/hooks/useStudyWorkspace', () => ({
  useStudyWorkspace: () => workspace,
}))

vi.mock('../../src/lib/data/tutor', () => ({
  requestTutor,
  TutorRequestError,
  tutorErrorMessage: (cause: unknown, fallback: string) =>
    cause instanceof Error ? cause.message : fallback,
}))

vi.mock('../../src/lib/data/revision', () => ({
  flashcardInputSchema: { safeParse: () => ({ success: true }) },
  listFlashcards,
  createFlashcard,
  updateFlashcard,
  deleteFlashcard,
  toggleFlashcardFlag,
  listQuizzes,
  createQuiz,
  createQuestion,
  deleteQuiz,
  duplicateQuiz,
  safeRevisionError: (_cause: unknown, fallback: string) => fallback,
}))

import { FlashcardsPage } from '../../src/features/flashcards/FlashcardsPage'
import { QuizzesPage } from '../../src/features/quizzes/QuizzesPage'

const flashcard = {
  id: ids.savedCard,
  user_id: ids.user,
  subject_id: ids.anatomy,
  topic_id: ids.upperLimb,
  front: 'Saved front',
  back: 'Saved back',
  tags: ['anatomy'],
  flagged: false,
  repetition: 0,
  ease_factor: 2.5,
  next_review_date: '2026-01-01',
  last_reviewed_at: null,
  review_version: 0,
  due_at: '2026-01-01T00:00:00.000Z',
  interval_days: 0,
  archived: false,
  created_at: '',
  updated_at: '',
}

const quiz = {
  id: ids.savedQuiz,
  user_id: ids.user,
  subject_id: ids.anatomy,
  title: 'Saved quiz',
  description: 'A saved practice set',
  source: 'personal' as const,
  pass_threshold: 0.6,
  created_at: '',
  updated_at: '',
}

function renderFlashcards(initialEntry = '/app/flashcards') {
  return render(
    <MemoryRouter initialEntries={[initialEntry]}>
      <FlashcardsPage />
    </MemoryRouter>,
  )
}

function renderQuizzes(initialEntry = '/app/quizzes') {
  return render(
    <MemoryRouter initialEntries={[initialEntry]}>
      <QuizzesPage />
    </MemoryRouter>,
  )
}

describe('AI library interactions', () => {
  beforeEach(() => {
    requestTutor.mockReset()
    listFlashcards.mockReset()
    createFlashcard.mockReset()
    updateFlashcard.mockReset()
    deleteFlashcard.mockReset()
    toggleFlashcardFlag.mockReset()
    listQuizzes.mockReset()
    createQuiz.mockReset()
    createQuestion.mockReset()
    deleteQuiz.mockReset()
    duplicateQuiz.mockReset()
    workspace.reload.mockReset()
    listFlashcards.mockResolvedValue([flashcard])
    listQuizzes.mockResolvedValue([quiz])
    createFlashcard.mockResolvedValue(flashcard)
    createQuiz.mockResolvedValue(quiz)
    createQuestion.mockResolvedValue({})
  })

  it('starts with the saved card library and opens manual creation accessibly', async () => {
    const user = userEvent.setup()
    renderFlashcards()

    expect(await screen.findByText('Saved front')).toBeInTheDocument()
    expect(
      screen.queryByRole('textbox', { name: 'Front · prompt' }),
    ).not.toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Manual card' }))
    expect(screen.getByRole('textbox', { name: 'Front · prompt' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Manual card' })).toHaveAttribute(
      'aria-expanded',
      'true',
    )
  })

  it('sends explicit AI context, preserves it for saves, and reloads the card list', async () => {
    const user = userEvent.setup()
    requestTutor.mockResolvedValue({
      operation: 'flashcards',
      cards: [
        { front: 'Generated front one', back: 'Generated back one' },
        { front: 'Generated front two', back: 'Generated back two' },
      ],
      sourceLabel: 'AI study draft',
    })
    renderFlashcards(
      `/app/flashcards?subjectId=${ids.anatomy}&topicId=${ids.upperLimb}&generate=1`,
    )

    await screen.findByRole('button', { name: /Generate cards/ })
    const topic = screen.getByRole('textbox', { name: 'Topic' })
    await user.clear(topic)
    await user.type(topic, 'Upper limb and nerves')
    await user.selectOptions(screen.getByRole('combobox', { name: 'Card count' }), '2')
    await user.selectOptions(
      screen.getByRole('combobox', { name: 'Difficulty' }),
      'exam_review',
    )
    await user.click(screen.getByRole('button', { name: /Generate cards/ }))

    await waitFor(() => expect(requestTutor).toHaveBeenCalledTimes(1))
    const firstRequest = requestTutor.mock.calls[0][0]
    expect(firstRequest.context).toMatchObject({
      subjectId: ids.anatomy,
      topicId: ids.upperLimb,
      questionCount: 2,
      difficulty: 'exam_review',
      sourceTitle: 'Upper limb and nerves',
    })
    expect(await screen.findByRole('textbox', { name: 'Draft 1 front' })).toHaveValue(
      'Generated front one',
    )

    await user.clear(topic)
    await user.type(topic, 'A different typed topic')
    await user.selectOptions(
      screen.getByRole('combobox', { name: 'AI subject' }),
      ids.physiology,
    )
    await user.click(screen.getByRole('button', { name: 'Save approved cards' }))

    await waitFor(() => expect(createFlashcard).toHaveBeenCalledTimes(2))
    expect(createFlashcard.mock.calls[0][0]).toMatchObject({
      subjectId: ids.anatomy,
      topicId: ids.upperLimb,
    })
    expect(listFlashcards).toHaveBeenCalledTimes(2)
    expect(screen.getByRole('status')).toHaveTextContent('2 cards saved')
  })

  it('aborts an upstream flashcard request when the user cancels', async () => {
    const user = userEvent.setup()
    let requestSignal: AbortSignal | undefined
    requestTutor.mockImplementation((_input: unknown, signal: AbortSignal) => {
      requestSignal = signal
      return new Promise((_resolve, reject) => {
        signal.addEventListener('abort', () =>
          reject(new DOMException('The request was aborted.', 'AbortError')),
        )
      })
    })
    renderFlashcards('/app/flashcards?generate=1')

    await screen.findByRole('button', { name: /Generate cards/ })
    await user.type(screen.getByRole('textbox', { name: 'Topic' }), 'Brachial plexus')
    await user.click(screen.getByRole('button', { name: /Generate cards/ }))
    await waitFor(() => expect(requestTutor).toHaveBeenCalledTimes(1))
    await user.click(
      screen.getByRole('button', { name: 'Cancel flashcard generation' }),
    )

    await screen.findByText('Flashcard generation cancelled.')
    expect(requestSignal?.aborted).toBe(true)
  })

  it('aborts a pending generation when the page unmounts', async () => {
    const user = userEvent.setup()
    let requestSignal: AbortSignal | undefined
    requestTutor.mockImplementation((_input: unknown, signal: AbortSignal) => {
      requestSignal = signal
      return new Promise((_resolve, reject) => {
        signal.addEventListener('abort', () =>
          reject(new DOMException('The request was aborted.', 'AbortError')),
        )
      })
    })
    const { unmount } = renderFlashcards('/app/flashcards?generate=1')

    await screen.findByRole('button', { name: /Generate cards/ })
    await user.type(screen.getByRole('textbox', { name: 'Topic' }), 'Neural pathways')
    await user.click(screen.getByRole('button', { name: /Generate cards/ }))
    await waitFor(() => expect(requestTutor).toHaveBeenCalledTimes(1))
    unmount()

    expect(requestSignal?.aborted).toBe(true)
  })

  it('keeps stable flashcard IDs and remaining drafts across a partial save retry', async () => {
    const user = userEvent.setup()
    requestTutor.mockResolvedValue({
      operation: 'flashcards',
      cards: [
        { front: 'First draft', back: 'First answer' },
        { front: 'Second draft', back: 'Second answer' },
      ],
      sourceLabel: 'AI study draft',
    })
    let saveCalls = 0
    createFlashcard.mockImplementation(async (_input: { id: string }) => {
      saveCalls += 1
      if (saveCalls === 2) throw new Error('temporary save failure')
      return flashcard
    })
    renderFlashcards('/app/flashcards?generate=1')

    await screen.findByRole('button', { name: /Generate cards/ })
    await user.type(screen.getByRole('textbox', { name: 'Topic' }), 'Neuroanatomy')
    await user.click(screen.getByRole('button', { name: /Generate cards/ }))
    await screen.findByRole('textbox', { name: 'Draft 2 front' })
    await user.click(screen.getByRole('button', { name: 'Save approved cards' }))

    await screen.findByRole('button', { name: 'Retry saving approved cards' })
    expect(screen.getByRole('textbox', { name: 'Draft 1 front' })).toBeDisabled()
    const failedId = createFlashcard.mock.calls[1][0].id
    await user.click(
      screen.getByRole('button', { name: 'Retry saving approved cards' }),
    )
    await waitFor(() => expect(saveCalls).toBe(3))

    expect(createFlashcard.mock.calls[2][0].id).toBe(failedId)
    expect(listFlashcards).toHaveBeenCalledTimes(2)
    expect(screen.getByRole('status')).toHaveTextContent('2 cards saved')
  })

  it('does not offer an auth retry that could repeatedly spend a request', async () => {
    const user = userEvent.setup()
    requestTutor.mockRejectedValue(
      new TutorRequestError('Sign in required', 'AUTH_REQUIRED', false),
    )
    renderFlashcards('/app/flashcards?generate=1')

    await screen.findByRole('button', { name: /Generate cards/ })
    await user.type(screen.getByRole('textbox', { name: 'Topic' }), 'Cell cycle')
    await user.click(screen.getByRole('button', { name: /Generate cards/ }))
    await screen.findByText('Sign in required')
    expect(
      screen.queryByRole('button', { name: 'Retry generation' }),
    ).not.toBeInTheDocument()
  })

  it('edits quiz drafts and retries partial saves with stable quiz and question IDs', async () => {
    const user = userEvent.setup()
    requestTutor.mockResolvedValue({
      operation: 'practice_questions',
      questions: [
        {
          prompt: 'What drives the cardiac cycle?',
          options: ['Pressure changes', 'Gravity'],
          correctIndex: 0,
          explanation: 'Pressure gradients move blood.',
        },
        {
          prompt: 'Which chamber pumps to the body?',
          options: ['Left ventricle', 'Right atrium'],
          correctIndex: 0,
          explanation: 'The left ventricle ejects into the aorta.',
        },
      ],
      sourceLabel: 'AI study draft',
    })
    listQuizzes.mockImplementation(async () =>
      listQuizzes.mock.calls.length > 1 ? [quiz] : [],
    )
    let questionSaveCalls = 0
    createQuestion.mockImplementation(async () => {
      questionSaveCalls += 1
      if (questionSaveCalls === 2) throw new Error('temporary question failure')
      return {}
    })
    renderQuizzes(
      `/app/quizzes?subjectId=${ids.anatomy}&topicId=${ids.upperLimb}&generate=1`,
    )

    await screen.findByRole('button', { name: /Generate questions/ })
    const topic = screen.getByRole('textbox', { name: 'Topic' })
    await user.clear(topic)
    await user.type(topic, 'Upper limb and conduction')
    await user.selectOptions(
      screen.getByRole('combobox', { name: 'Question count' }),
      '2',
    )
    await user.selectOptions(
      screen.getByRole('combobox', { name: 'Difficulty' }),
      'exam_review',
    )
    await user.click(screen.getByRole('button', { name: /Generate questions/ }))
    const prompt = await screen.findByRole('textbox', { name: 'Question 1 prompt' })
    await user.clear(prompt)
    await user.type(prompt, 'What creates the cardiac cycle?')

    await waitFor(() => expect(requestTutor).toHaveBeenCalledTimes(1))
    expect(requestTutor.mock.calls[0][0].context).toMatchObject({
      subjectId: ids.anatomy,
      topicId: ids.upperLimb,
      questionCount: 2,
      difficulty: 'exam_review',
      sourceTitle: 'Upper limb and conduction',
    })
    await user.click(screen.getByRole('button', { name: 'Save approved questions' }))

    await screen.findByRole('button', { name: 'Retry saving approved questions' })
    expect(screen.getByRole('textbox', { name: 'Question 2 prompt' })).toBeDisabled()
    const firstQuizId = createQuiz.mock.calls[0][0].id
    const failedQuestionId = createQuestion.mock.calls[1][1].id
    await user.click(
      screen.getByRole('button', { name: 'Retry saving approved questions' }),
    )

    await waitFor(() => expect(questionSaveCalls).toBe(3))
    expect(createQuiz.mock.calls[1][0].id).toBe(firstQuizId)
    expect(createQuestion.mock.calls[2][1].id).toBe(failedQuestionId)
    expect(listQuizzes).toHaveBeenCalledTimes(2)
    expect(await screen.findByText(/saved with 2 questions/)).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Open quiz editor' })).toHaveAttribute(
      'href',
      `/app/quizzes/${firstQuizId}/edit`,
    )
  })
})
