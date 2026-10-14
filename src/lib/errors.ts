import { ZodError } from 'zod'

export class StudyDataError extends Error {
  constructor(message: string) {
    super(message)
    this.name = 'StudyDataError'
  }
}

export function studyErrorMessage(
  cause: unknown,
  fallback = 'The request could not be completed. Check your connection and try again.',
) {
  if (cause instanceof ZodError)
    return cause.issues.map((issue) => issue.message).join(' ')
  if (cause instanceof StudyDataError) return cause.message
  return fallback
}
