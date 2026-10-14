import { z } from 'zod'

export const tutorOperationSchema = z.enum([
  'chat',
  'practice_questions',
  'flashcards',
  'revision_plan',
])
export const tutorDifficultySchema = z.enum(['first_year', 'gentle', 'exam_review'])
export const tutorFormatSchema = z.enum([
  'concise',
  'detailed',
  'comparison',
  'revision',
])

export const tutorContextSchema = z.strictObject({
  subjectId: z.string().uuid().nullable(),
  topicId: z.string().uuid().nullable(),
  difficulty: tutorDifficultySchema,
  format: tutorFormatSchema,
  questionCount: z.number().int().min(1).max(8),
  sourceText: z.string().max(12000),
  sourceTitle: z.string().trim().max(160).default(''),
  taskIds: z.array(z.string().uuid()).max(5).default([]),
  deadline: z.iso.date().nullable().default(null),
})

export const tutorRequestSchema = z
  .strictObject({
    requestId: z.string().uuid(),
    operation: tutorOperationSchema,
    message: z.string().trim().min(1).max(6000),
    context: tutorContextSchema,
    history: z
      .array(
        z.strictObject({
          role: z.enum(['user', 'assistant']),
          content: z.string().min(1).max(6000),
        }),
      )
      .max(6)
      .default([]),
  })
  .superRefine((value, ctx) => {
    if (value.context.topicId && !value.context.subjectId)
      ctx.addIssue({ code: 'custom', message: 'Choose a subject for this topic.' })
    if (value.operation === 'revision_plan' && !value.context.deadline)
      ctx.addIssue({ code: 'custom', message: 'Choose your own revision deadline.' })
    if (value.history.reduce((total, item) => total + item.content.length, 0) > 12000)
      ctx.addIssue({ code: 'custom', message: 'Conversation context is too long.' })
  })

export const practiceQuestionSchema = z
  .strictObject({
    prompt: z.string().trim().min(1).max(2000),
    options: z.array(z.string().trim().min(1).max(500)).min(2).max(6),
    correctIndex: z.number().int().min(0),
    explanation: z.string().trim().min(1).max(3000),
  })
  .refine(
    (question) => question.correctIndex < question.options.length,
    'The answer must point to an option.',
  )

export const practiceQuestionsSchema = z.object({
  questions: z.array(practiceQuestionSchema).min(1).max(8),
})

export const draftFlashcardSchema = z.object({
  front: z.string().trim().min(1).max(2000),
  back: z.string().trim().min(1).max(4000),
})

export const draftFlashcardsSchema = z.object({
  cards: z.array(draftFlashcardSchema).min(1).max(8),
})

export type TutorOperation = z.infer<typeof tutorOperationSchema>
export type TutorContext = z.infer<typeof tutorContextSchema>
export type TutorRequest = z.infer<typeof tutorRequestSchema>
export type PracticeQuestion = z.infer<typeof practiceQuestionSchema>
export type DraftFlashcard = z.infer<typeof draftFlashcardSchema>

export type TutorResult =
  | { operation: 'chat'; answer: string; sourceLabel: string }
  | {
      operation: 'practice_questions'
      questions: PracticeQuestion[]
      sourceLabel: string
    }
  | { operation: 'flashcards'; cards: DraftFlashcard[]; sourceLabel: string }
  | { operation: 'revision_plan'; answer: string; sourceLabel: string }

export type TutorMessage = {
  id: string
  role: 'user' | 'tutor'
  content: string
  result?: TutorResult
}

const sourceLabel = z.string().trim().min(1).max(300)
export const tutorResultSchema = z.discriminatedUnion('operation', [
  z.object({
    operation: z.literal('chat'),
    answer: z.string().trim().min(1).max(20000),
    sourceLabel,
  }),
  z.object({
    operation: z.literal('revision_plan'),
    answer: z.string().trim().min(1).max(20000),
    sourceLabel,
  }),
  z.object({
    operation: z.literal('practice_questions'),
    questions: practiceQuestionsSchema.shape.questions,
    sourceLabel,
  }),
  z.object({
    operation: z.literal('flashcards'),
    cards: draftFlashcardsSchema.shape.cards,
    sourceLabel,
  }),
])
