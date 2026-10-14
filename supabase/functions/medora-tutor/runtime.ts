import { tutorResultSchema, type TutorRequest } from '../_shared/tutor-contracts.ts'
import { failures, TutorFailure, type FailureCode } from './errors.ts'

export const maxTutorBodyBytes = 50000

export function corsHeaders(origin: string | null, allowedOrigin: string | null) {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    'Cache-Control': 'no-store',
    Vary: 'Origin',
  }
  if (origin && allowedOrigin && origin === allowedOrigin) {
    headers['Access-Control-Allow-Origin'] = origin
    headers['Access-Control-Allow-Headers'] = 'authorization, apikey, content-type'
    headers['Access-Control-Allow-Methods'] = 'POST, OPTIONS'
  }
  return headers
}

export function tutorFailureResponse(
  code: FailureCode,
  origin: string | null,
  allowedOrigin: string | null,
  statusOverride?: number,
) {
  const failure = failures[code]
  return new Response(
    JSON.stringify({
      error: failure[1],
      code,
      retryable: [429, 502, 503, 504].includes(failure[0]),
    }),
    {
      status: statusOverride ?? failure[0],
      headers: corsHeaders(origin, allowedOrigin),
    },
  )
}

export function tutorPayloadResponse(
  payload: Record<string, unknown>,
  origin: string | null,
  allowedOrigin: string | null,
) {
  return new Response(JSON.stringify(payload), {
    status: 200,
    headers: corsHeaders(origin, allowedOrigin),
  })
}

function sourceLabel(request: TutorRequest) {
  return request.context.sourceText
    ? 'Based on the selected study context and your supplied excerpt; no external source was verified.'
    : 'General model knowledge; no verified source was attached.'
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

export function parseTutorResult(request: TutorRequest, text: string) {
  const label = sourceLabel(request)
  if (request.operation === 'chat' || request.operation === 'revision_plan') {
    const result = tutorResultSchema.safeParse({
      operation: request.operation,
      answer: text,
      sourceLabel: label,
    })
    if (!result.success) throw new TutorFailure('MALFORMED_RESPONSE')
    return result.data
  }

  const clean = text
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/, '')
    .trim()
  let parsed: unknown
  try {
    parsed = JSON.parse(clean) as unknown
  } catch {
    throw new TutorFailure('MALFORMED_RESPONSE')
  }
  if (!isRecord(parsed)) throw new TutorFailure('MALFORMED_RESPONSE')

  const result = tutorResultSchema.safeParse({
    ...parsed,
    operation: request.operation,
    sourceLabel: label,
  })
  if (!result.success) throw new TutorFailure('MALFORMED_RESPONSE')
  if (
    (request.operation === 'practice_questions' &&
      result.data.operation === 'practice_questions' &&
      result.data.questions.length !== request.context.questionCount) ||
    (request.operation === 'flashcards' &&
      result.data.operation === 'flashcards' &&
      result.data.cards.length !== request.context.questionCount)
  )
    throw new TutorFailure('MALFORMED_RESPONSE')
  return result.data
}

// Only the exact server RPC success value authorizes a provider call.
export function reservationFailure(data: unknown): FailureCode | null {
  switch (data) {
    case 'accepted':
      return null
    case 'not_enabled':
      return 'NOT_ENABLED'
    case 'daily_limit':
      return 'QUOTA_LIMIT'
    case 'busy':
    case 'too_soon':
      return 'BUSY'
    case 'duplicate':
      return 'DUPLICATE'
    default:
      return 'QUOTA_UNAVAILABLE'
  }
}

export type TutorUsageService = {
  rpc(
    functionName: 'finish_tutor_request',
    args: {
      target_user: string
      target_request: string
      outcome: 'succeeded' | 'failed' | 'cancelled'
      output_chars: number
      input_token_count: number
      output_token_count: number
    },
  ): PromiseLike<unknown>
}

// Supabase's RPC builder is PromiseLike rather than a native Promise. Await it
// inside the error boundary so accounting failures never replace the response.
export async function finishTutorUsage(
  service: TutorUsageService,
  userId: string,
  requestId: string,
  outcome: 'succeeded' | 'failed' | 'cancelled',
  outputCharacters: number,
  inputTokens: number,
  outputTokens: number,
) {
  try {
    await service.rpc('finish_tutor_request', {
      target_user: userId,
      target_request: requestId,
      outcome,
      output_chars: outputCharacters,
      input_token_count: inputTokens,
      output_token_count: outputTokens,
    })
  } catch {
    // Usage finalization is best effort. Never expose the RPC error to the caller.
  }
}
