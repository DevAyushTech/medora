import { z } from 'zod'

import type {
  Flashcard,
  Quiz,
  QuizAttempt,
  QuizQuestion,
  QuizResponse,
  ReviewRating,
} from '../../types/database'
import { studyErrorMessage } from '../errors'
import { supabase } from '../supabase/client'
import {
  calculateNextReview,
  type ReviewState,
} from '../../features/flashcards/scheduler'
import { normalizeTags } from '../../features/flashcards/format'

export type PublicQuizQuestion = Omit<QuizQuestion, 'correct_index' | 'correct_indices'>
export type QuizWithQuestions = { quiz: Quiz; questions: QuizQuestion[] }
export type PublicQuiz = { quiz: Quiz; questions: PublicQuizQuestion[] }
export type QuizSession = PublicQuiz & {
  attemptId: string
  startedAt: string
  answerVersion: number
  answers: Record<string, number[]>
}
export type QuizAttemptResult = Omit<QuizAttempt, 'user_id'>

const uuid = z.string().uuid()
export const flashcardInputSchema = z
  .object({
    id: uuid.optional(),
    front: z.string().trim().min(1, 'Write a prompt on the front.').max(10000),
    back: z.string().trim().min(1, 'Write an answer on the back.').max(10000),
    subjectId: uuid.nullable(),
    topicId: uuid.nullable(),
    tags: z.array(z.string().trim().min(1).max(40)).max(30),
    flagged: z.boolean(),
  })
  .refine((value) => !value.topicId || Boolean(value.subjectId), {
    path: ['subjectId'],
    message: 'Choose a subject before assigning a topic.',
  })

export const quizInputSchema = z.object({
  id: uuid.optional(),
  title: z.string().trim().min(1, 'Enter a quiz title.').max(240),
  description: z.string().trim().max(2000),
  subjectId: uuid.nullable(),
  passThreshold: z.number().min(0).max(1),
})

export const questionInputSchema = z
  .object({
    id: uuid.optional(),
    questionType: z.enum(['single_choice', 'multiple_select', 'true_false']),
    prompt: z.string().trim().min(1, 'Enter a question.').max(10000),
    options: z
      .array(z.string().trim().min(1, 'Answer options cannot be empty.').max(1000))
      .min(2)
      .max(8),
    correctIndices: z.array(z.number().int().min(0)).min(1),
    explanation: z.string().max(10000),
    marks: z.number().positive().max(1000),
    topicId: uuid.nullable(),
    position: z.number().int().min(0),
  })
  .superRefine((value, context) => {
    if (value.questionType === 'true_false' && value.options.length !== 2)
      context.addIssue({
        code: 'custom',
        path: ['options'],
        message: 'True/false questions require two options.',
      })
    if (value.questionType !== 'multiple_select' && value.correctIndices.length !== 1)
      context.addIssue({
        code: 'custom',
        path: ['correctIndices'],
        message: 'Choose exactly one correct answer.',
      })
    if (value.correctIndices.some((index) => index >= value.options.length))
      context.addIssue({
        code: 'custom',
        path: ['correctIndices'],
        message: 'Correct answers must point to an option.',
      })
  })

function client() {
  if (!supabase) throw new Error('MEDORA is not configured for revision data.')
  return supabase
}

async function userId() {
  const { data, error } = await client().auth.getUser()
  if (error || !data.user)
    throw new Error('A verified session is required for this action.')
  return data.user.id
}

export async function listFlashcards() {
  const { data, error } = await client()
    .from('flashcards')
    .select('*')
    .eq('archived', false)
    .order('next_review_date')
    .order('created_at', { ascending: false })
  if (error) throw new Error('Flashcards could not be loaded.')
  return data
}

export async function createFlashcard(input: unknown) {
  const value = flashcardInputSchema.parse(input)
  const cardId = value.id ?? crypto.randomUUID()
  const { data, error } = await client()
    .from('flashcards')
    .insert({
      id: cardId,
      user_id: await userId(),
      front: value.front,
      back: value.back,
      subject_id: value.subjectId,
      topic_id: value.topicId,
      tags: normalizeTags(value.tags.join(',')),
      flagged: value.flagged,
    })
    .select('*')
    .single()
  if (error || !data) {
    const existing = await client()
      .from('flashcards')
      .select('*')
      .eq('id', cardId)
      .maybeSingle()
    if (!existing.error && existing.data) return existing.data
    throw new Error('Flashcard could not be created.')
  }
  return data
}

export async function updateFlashcard(id: string, input: unknown) {
  const value = flashcardInputSchema.parse(input)
  const { data, error } = await client()
    .from('flashcards')
    .update({
      front: value.front,
      back: value.back,
      subject_id: value.subjectId,
      topic_id: value.topicId,
      tags: normalizeTags(value.tags.join(',')),
      flagged: value.flagged,
    })
    .eq('id', uuid.parse(id))
    .select('*')
    .single()
  if (error || !data) throw new Error('Flashcard could not be updated.')
  return data
}

export async function deleteFlashcard(id: string) {
  const { data, error } = await client()
    .from('flashcards')
    .delete()
    .eq('id', uuid.parse(id))
    .select('id')
    .single()
  if (error || !data)
    throw new Error('Flashcard could not be deleted. Reload and retry.')
}

export async function toggleFlashcardFlag(id: string, flagged: boolean) {
  const { data, error } = await client()
    .from('flashcards')
    .update({ flagged })
    .eq('id', uuid.parse(id))
    .select('id')
    .single()
  if (error || !data) throw new Error('The flag could not be updated.')
}

export async function dueFlashcards(today: string, limit = 100) {
  const { data, error } = await client()
    .from('flashcards')
    .select('*')
    .eq('archived', false)
    .lte('next_review_date', today)
    .order('next_review_date')
    .limit(limit)
  if (error) throw new Error('Due flashcards could not be loaded.')
  return data
}

export async function newFlashcards(limit = 20) {
  const { data, error } = await client()
    .from('flashcards')
    .select('*')
    .eq('archived', false)
    .eq('repetition', 0)
    .is('last_reviewed_at', null)
    .order('created_at')
    .limit(limit)
  if (error) throw new Error('New flashcards could not be loaded.')
  return data
}

export async function listReviewEvents(cardId?: string) {
  let query = client()
    .from('review_events')
    .select('*')
    .order('reviewed_at', { ascending: false })
    .limit(500)
  if (cardId) query = query.eq('flashcard_id', uuid.parse(cardId))
  const { data, error } = await query
  if (error) throw new Error('Review history could not be loaded.')
  return data
}

export async function loadRevisionInsights(today: string) {
  const [due, fresh, reviews, attempts] = await Promise.all([
    client()
      .from('flashcards')
      .select('id', { count: 'exact', head: true })
      .eq('archived', false)
      .lte('next_review_date', today),
    client()
      .from('flashcards')
      .select('id', { count: 'exact', head: true })
      .eq('archived', false)
      .eq('repetition', 0)
      .is('last_reviewed_at', null),
    client()
      .from('review_events')
      .select('id', { count: 'exact', head: true })
      .eq('reviewed_on', today),
    client()
      .from('quiz_attempts')
      .select('id', { count: 'exact', head: true })
      .not('completed_at', 'is', null),
  ])
  if (due.error || fresh.error || reviews.error || attempts.error)
    throw new Error('Revision insights could not be loaded.')
  return {
    due: due.count ?? 0,
    fresh: fresh.count ?? 0,
    reviewsToday: reviews.count ?? 0,
    quizAttempts: attempts.count ?? 0,
  }
}

export async function recordFlashcardReview(
  card: Flashcard,
  rating: ReviewRating,
  reviewDate: string,
  timezone: string,
  sessionId: string = crypto.randomUUID(),
  eventKey: string = crypto.randomUUID(),
) {
  const state: ReviewState = {
    repetition: card.repetition,
    easeFactor: card.ease_factor,
    intervalDays: card.interval_days,
    dueDate: card.next_review_date,
  }
  const next = calculateNextReview(state, rating, reviewDate)
  const { data, error } = await client().rpc('record_flashcard_review', {
    target_card: card.id,
    event_key: eventKey,
    review_session: sessionId,
    review_outcome: rating,
    expected_version: card.review_version,
  })
  void timezone
  if (error)
    throw new Error('Review could not be saved. Your card is still here; retry safely.')
  void reviewDate
  return { saved: Boolean(data), next }
}

export async function listQuizzes() {
  const { data, error } = await client()
    .from('quizzes')
    .select('*')
    .order('updated_at', { ascending: false })
  if (error) throw new Error('Quizzes could not be loaded.')
  return data
}

export async function createQuiz(input: unknown) {
  const value = quizInputSchema.parse(input)
  const quizId = value.id ?? crypto.randomUUID()
  const { data, error } = await client()
    .from('quizzes')
    .insert({
      id: quizId,
      user_id: await userId(),
      title: value.title,
      description: value.description,
      subject_id: value.subjectId,
      pass_threshold: value.passThreshold,
      source: 'personal',
    })
    .select('*')
    .single()
  if (error || !data) {
    const existing = await client()
      .from('quizzes')
      .select('*')
      .eq('id', quizId)
      .maybeSingle()
    if (!existing.error && existing.data) return existing.data
    throw new Error('Quiz could not be created.')
  }
  return data
}

export async function updateQuiz(id: string, input: unknown) {
  const value = quizInputSchema.parse(input)
  const { data, error } = await client()
    .from('quizzes')
    .update({
      title: value.title,
      description: value.description,
      subject_id: value.subjectId,
      pass_threshold: value.passThreshold,
    })
    .eq('id', uuid.parse(id))
    .select('*')
    .single()
  if (error || !data) throw new Error('Quiz could not be updated.')
  return data
}

export async function deleteQuiz(id: string) {
  const { data, error } = await client()
    .from('quizzes')
    .delete()
    .eq('id', uuid.parse(id))
    .select('id')
    .single()
  if (error || !data) throw new Error('Quiz could not be deleted. Reload and retry.')
}

export async function duplicateQuiz(id: string) {
  const newId = crypto.randomUUID()
  const { data, error } = await client().rpc('duplicate_quiz', {
    target_quiz: uuid.parse(id),
    request_id: newId,
  })
  if (error || !data) throw new Error('Quiz could not be duplicated.')
  return data as string
}

export async function createQuestion(quizId: string, input: unknown) {
  const value = questionInputSchema.parse(input)
  const questionId = value.id ?? crypto.randomUUID()
  const { data, error } = await client()
    .from('quiz_questions')
    .insert({
      id: questionId,
      user_id: await userId(),
      quiz_id: uuid.parse(quizId),
      topic_id: value.topicId,
      question_type: value.questionType,
      prompt: value.prompt,
      options: value.options,
      correct_index: value.correctIndices[0],
      correct_indices: value.correctIndices,
      explanation: value.explanation,
      marks: value.marks,
      position: value.position,
    })
    .select('*')
    .single()
  if (error || !data) {
    const existing = await client()
      .from('quiz_questions')
      .select('*')
      .eq('id', questionId)
      .maybeSingle()
    if (!existing.error && existing.data) return existing.data
    throw new Error('Question could not be created.')
  }
  return data
}

export async function updateQuestion(id: string, input: unknown) {
  const value = questionInputSchema.parse(input)
  const { data, error } = await client()
    .from('quiz_questions')
    .update({
      topic_id: value.topicId,
      question_type: value.questionType,
      prompt: value.prompt,
      options: value.options,
      correct_index: value.correctIndices[0],
      correct_indices: value.correctIndices,
      explanation: value.explanation,
      marks: value.marks,
      position: value.position,
    })
    .eq('id', uuid.parse(id))
    .select('*')
    .single()
  if (error || !data) throw new Error('Question could not be updated.')
  return data
}

export async function updateQuestionPosition(id: string, position: number) {
  const { data, error } = await client()
    .from('quiz_questions')
    .update({ position: z.number().int().min(0).parse(position) })
    .eq('id', uuid.parse(id))
    .select('id')
    .single()
  if (error || !data) throw new Error('Question order could not be saved.')
}

export async function deleteQuestion(id: string) {
  const { data, error } = await client()
    .from('quiz_questions')
    .delete()
    .eq('id', uuid.parse(id))
    .select('id')
    .single()
  if (error || !data) throw new Error('Question could not be deleted.')
}

export async function loadQuizForEdit(id: string): Promise<QuizWithQuestions> {
  const [quizResult, questionResult] = await Promise.all([
    client().from('quizzes').select('*').eq('id', uuid.parse(id)).single(),
    client()
      .from('quiz_questions')
      .select('*')
      .eq('quiz_id', uuid.parse(id))
      .order('position'),
  ])
  if (quizResult.error || !quizResult.data || questionResult.error)
    throw new Error('Quiz could not be loaded.')
  return { quiz: quizResult.data, questions: questionResult.data }
}

export async function loadQuizForTaking(id: string): Promise<PublicQuiz> {
  const session = await startQuizAttempt(id)
  return { quiz: session.quiz, questions: session.questions }
}

export async function startQuizAttempt(
  id: string,
  requestId: string = crypto.randomUUID(),
): Promise<QuizSession> {
  const quizResult = await client()
    .from('quizzes')
    .select('*')
    .eq('id', uuid.parse(id))
    .single()
  if (quizResult.error || !quizResult.data) throw new Error('Quiz could not be loaded.')
  const { data, error } = await client().rpc('start_quiz_attempt', {
    target_quiz: uuid.parse(id),
    request_id: uuid.parse(requestId),
  })
  if (error || !data) throw new Error('Quiz attempt could not be started.')
  const result = data as {
    id: string
    started_at: string
    answer_version: number
    answers: Record<string, number[]>
    questions: PublicQuizQuestion[]
  }
  return {
    quiz: quizResult.data,
    questions: result.questions,
    attemptId: result.id,
    startedAt: result.started_at,
    answerVersion: result.answer_version,
    answers: result.answers ?? {},
  }
}

export async function saveQuizAnswers(
  attemptId: string,
  answers: Record<string, number[]>,
  expectedVersion: number,
) {
  const { data, error } = await client().rpc('save_quiz_answers', {
    target_attempt: uuid.parse(attemptId),
    answers,
    expected_version: expectedVersion,
  })
  if (error)
    throw new Error('Answers could not be saved. Retry without losing your selections.')
  return Number(data)
}

export async function loadQuizForScoring(id: string) {
  const result = await loadQuizForEdit(id)
  return result
}

export async function listQuizAttempts(quizId?: string) {
  let query = client()
    .from('quiz_attempts')
    .select(
      'id,user_id,quiz_id,created_at,updated_at,started_at,completed_at,score,max_score,percentage,passed',
    )
    .order('created_at', { ascending: false })
    .limit(100)
  if (quizId) query = query.eq('quiz_id', uuid.parse(quizId))
  const { data, error } = await query
  if (error) throw new Error('Quiz history could not be loaded.')
  return data
}

export async function loadQuizAttempt(attemptId: string, quizId: string) {
  const { data, error } = await client().rpc('get_quiz_attempt', {
    target_attempt: uuid.parse(attemptId),
  })
  if (error || !data) throw new Error('Quiz result could not be loaded.')
  const result = data as {
    id: string
    quiz_id: string | null
    title: string
    started_at: string
    completed_at: string | null
    score: number | null
    max_score: number | null
    percentage: number | null
    passed: boolean | null
    responses: unknown[]
  }
  if (result.quiz_id !== quizId) throw new Error('Quiz result could not be loaded.')
  if (!result.completed_at)
    throw new Error(
      'This attempt is still in progress. Resume it before reviewing results.',
    )
  return {
    attempt: {
      id: result.id,
      quiz_id: result.quiz_id,
      created_at: result.started_at,
      updated_at: result.completed_at ?? result.started_at,
      started_at: result.started_at,
      completed_at: result.completed_at,
      score: result.score,
      max_score: result.max_score,
      percentage: result.percentage,
      passed: result.passed,
    } satisfies QuizAttemptResult,
    responses: result.responses as QuizResponse[],
  }
}

export async function submitQuizAttempt(input: {
  attemptId: string
  answers: Record<string, number[]>
}) {
  const { data, error } = await client().rpc('submit_quiz_attempt', {
    target_attempt: uuid.parse(input.attemptId),
    answers: input.answers,
  })
  if (error)
    throw new Error(
      'Quiz attempt could not be saved. Your answers are still on this screen; retry safely.',
    )
  return data
}

export function safeRevisionError(error: unknown, fallback: string) {
  return studyErrorMessage(error, fallback)
}
