import { z } from 'zod'

import { browserSupabaseConfig, supabase } from '../supabase/client'
import {
  tutorRequestSchema,
  tutorResultSchema,
  type TutorRequest,
  type TutorResult,
} from '../../features/tutor/contracts'
import { classifyTutorInput } from '../../features/tutor/safety'

export class TutorRequestError extends Error {
  readonly code: string
  readonly retryable: boolean

  constructor(message: string, code = 'TUTOR_REQUEST_FAILED', retryable = false) {
    super(message)
    this.name = 'TutorRequestError'
    this.code = code
    this.retryable = retryable
  }
}

function requireClient() {
  if (!supabase)
    throw new TutorRequestError(
      'AI tutor is not configured for this workspace.',
      'TUTOR_UNAVAILABLE',
    )
  return supabase
}

export async function requestTutor(
  input: unknown,
  signal?: AbortSignal,
): Promise<TutorResult> {
  const request = tutorRequestSchema.parse(input) as TutorRequest
  const safety = classifyTutorInput(
    `${request.message}\n${request.context.sourceText}\n${request.context.sourceTitle}\n${request.history.map((item) => item.content).join('\n')}`,
  )
  if (!safety.allowed)
    throw new TutorRequestError(safety.message, 'EDUCATIONAL_BOUNDARY')
  const client = requireClient()
  if (!browserSupabaseConfig)
    throw new TutorRequestError(
      'AI tutor is not configured for this workspace.',
      'TUTOR_UNAVAILABLE',
    )
  const { data: sessionData, error: sessionError } = await client.auth.getSession()
  if (sessionError || !sessionData.session?.access_token) {
    throw new TutorRequestError(
      'A verified session is required to use the tutor.',
      'AUTH_REQUIRED',
    )
  }

  let response: Response
  try {
    response = await fetch(`${browserSupabaseConfig.url}/functions/v1/medora-tutor`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${sessionData.session.access_token}`,
        apikey: browserSupabaseConfig.key,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(request),
      signal,
    })
  } catch (cause) {
    if (cause instanceof DOMException && cause.name === 'AbortError') throw cause
    throw new TutorRequestError(
      'The tutor could not be reached. Try again shortly.',
      'NETWORK_ERROR',
      true,
    )
  }

  const payload: unknown = await response.json().catch(() => null)
  if (!response.ok) {
    const errorPayload = z
      .object({
        error: z.string().optional(),
        code: z.string().optional(),
        retryable: z.boolean().optional(),
      })
      .safeParse(payload)
    throw new TutorRequestError(
      errorPayload.success && errorPayload.data.error
        ? errorPayload.data.error
        : 'The tutor is temporarily unavailable.',
      errorPayload.success && errorPayload.data.code
        ? errorPayload.data.code
        : response.status === 429
          ? 'QUOTA_LIMIT'
          : 'TUTOR_UNAVAILABLE',
      errorPayload.success
        ? Boolean(errorPayload.data.retryable)
        : response.status >= 500,
    )
  }
  const result = tutorResultSchema.safeParse(payload)
  if (!result.success)
    throw new TutorRequestError(
      'The tutor returned an incomplete response. Nothing was saved.',
      'MALFORMED_RESPONSE',
      true,
    )
  if (
    (result.data.operation === 'practice_questions' &&
      result.data.questions.length !== request.context.questionCount) ||
    (result.data.operation === 'flashcards' &&
      result.data.cards.length !== request.context.questionCount)
  )
    throw new TutorRequestError(
      'The tutor returned an incomplete response. Nothing was saved.',
      'MALFORMED_RESPONSE',
      true,
    )
  return result.data
}

export function tutorErrorMessage(
  cause: unknown,
  fallback = 'The tutor request could not be completed.',
) {
  if (cause instanceof z.ZodError)
    return cause.issues.map((issue) => issue.message).join(' ')
  if (cause instanceof TutorRequestError) return cause.message
  if (cause instanceof DOMException && cause.name === 'AbortError')
    return 'Tutor request cancelled.'
  return fallback
}
