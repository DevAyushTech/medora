import type { QuizQuestion, QuizQuestionType } from '../../types/database'

export type Answer = number[]

export function normalizeAnswer(answer: number[]) {
  return [...new Set(answer)].sort((a, b) => a - b)
}

export function isAnswerCorrect(
  question: Pick<QuizQuestion, 'question_type' | 'correct_index' | 'correct_indices'>,
  answer: Answer,
) {
  const expected =
    question.question_type === 'single_choice' ||
    question.question_type === 'true_false'
      ? [question.correct_index]
      : question.correct_indices
  return (
    JSON.stringify(normalizeAnswer(expected)) ===
    JSON.stringify(normalizeAnswer(answer))
  )
}

export function scoreQuiz(
  questions: Array<
    Pick<QuizQuestion, 'question_type' | 'correct_index' | 'correct_indices' | 'marks'>
  >,
  answers: Map<string, Answer>,
) {
  let score = 0
  let maxScore = 0
  const correctness = new Map<string, boolean>()
  questions.forEach((question, index) => {
    const key = String(index)
    const marks = question.marks > 0 ? question.marks : 0
    maxScore += marks
    const correct = isAnswerCorrect(question, answers.get(key) ?? [])
    if (correct) score += marks
    correctness.set(key, correct)
  })
  return { score, maxScore, percentage: maxScore ? score / maxScore : 0, correctness }
}

export function scoreQuestions(
  questions: QuizQuestion[],
  answers: Map<string, Answer>,
) {
  let score = 0
  let maxScore = 0
  const correctness = new Map<string, boolean>()
  for (const question of questions) {
    const marks = question.marks > 0 ? question.marks : 0
    maxScore += marks
    const correct = isAnswerCorrect(question, answers.get(question.id) ?? [])
    if (correct) score += marks
    correctness.set(question.id, correct)
  }
  return { score, maxScore, percentage: maxScore ? score / maxScore : 0, correctness }
}

export function validateQuestion(
  type: QuizQuestionType,
  prompt: string,
  options: string[],
  correctIndices: number[],
) {
  if (!prompt.trim() || options.length < 2 || options.some((option) => !option.trim()))
    return false
  if (type === 'true_false' && options.length !== 2) return false
  if (
    !correctIndices.length ||
    correctIndices.some((index) => index < 0 || index >= options.length)
  )
    return false
  if (
    (type === 'single_choice' || type === 'true_false') &&
    correctIndices.length !== 1
  )
    return false
  return true
}
