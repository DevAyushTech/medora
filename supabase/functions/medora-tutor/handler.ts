import { createClient, type SupabaseClient } from '@supabase/supabase-js'
import type { Database } from '../../../src/types/database.ts'
import { tutorRequestSchema, type TutorRequest } from '../_shared/tutor-contracts.ts'
import { classifyTutorInput } from '../_shared/tutor-safety.ts'
import {
  allowedTutorOrigin,
  isValidSupabaseUrl,
  parseTutorConfig,
  type TutorProviderConfig,
  type Env,
} from './config.ts'
import { TutorFailure, type FailureCode } from './errors.ts'
import { runWithProviderFallback } from './fallback.ts'
import { buildTutorMessages, type AuthorizedStudyContext } from './prompts.ts'
import {
  createGroqProvider,
  createOpenRouterProvider,
  generateWithTimeout,
  readLimitedJson,
} from './provider.ts'
import {
  corsHeaders,
  finishTutorUsage,
  maxTutorBodyBytes,
  parseTutorResult,
  reservationFailure,
  tutorFailureResponse,
  tutorPayloadResponse,
} from './runtime.ts'

type TutorSupabaseClient = SupabaseClient<Database>
type HandlerDependencies = {
  createClient?: typeof createClient
}

const AUTH_TIMEOUT_MS = 5000
const CONTEXT_TIMEOUT_MS = 7000
const QUOTA_TIMEOUT_MS = 4000
const ACCOUNTING_TIMEOUT_MS = 3000

function boundedFetch(
  fetcher: typeof fetch,
  timeoutMs: number,
  parentSignal?: AbortSignal,
): typeof fetch {
  return async (input, init) => {
    const controller = new AbortController()
    const abort = () => controller.abort()
    const signals = [init?.signal, parentSignal].filter(
      (signal): signal is AbortSignal => Boolean(signal),
    )
    signals.forEach((signal) => {
      if (signal.aborted) controller.abort()
      else signal.addEventListener('abort', abort, { once: true })
    })
    const timer = setTimeout(() => controller.abort(), timeoutMs)
    try {
      return await fetcher(input, { ...init, signal: controller.signal })
    } finally {
      clearTimeout(timer)
      signals.forEach((signal) => signal.removeEventListener('abort', abort))
    }
  }
}

function stageSignal(parent: AbortSignal | undefined, timeoutMs: number) {
  const controller = new AbortController()
  const abort = () => controller.abort()
  if (parent?.aborted) abort()
  else parent?.addEventListener('abort', abort, { once: true })
  const timer = setTimeout(abort, timeoutMs)
  return {
    signal: controller.signal,
    dispose() {
      clearTimeout(timer)
      parent?.removeEventListener('abort', abort)
    },
  }
}

// The Deno entrypoint supplies server environment values. Fetch injection lets
// tests exercise the real Supabase RPC builders without a network or credentials.
export function createTutorHandler(
  env: Env,
  fetcher: typeof fetch = fetch,
  dependencies: HandlerDependencies = {},
) {
  const createSupabaseClient = dependencies.createClient ?? createClient
  const config = parseTutorConfig(env)
  const allowedOrigin = allowedTutorOrigin(env)
  const supabaseUrl = env('SUPABASE_URL')
  const supabaseAnonKey = env('SUPABASE_ANON_KEY')
  const serviceRoleKey = env('SUPABASE_SERVICE_ROLE_KEY')

  function respond(code: FailureCode, origin: string | null, statusOverride?: number) {
    return tutorFailureResponse(code, origin, allowedOrigin, statusOverride)
  }

  function respondPayload(payload: Record<string, unknown>, origin: string | null) {
    return tutorPayloadResponse(payload, origin, allowedOrigin)
  }

  function providerFor(settings: TutorProviderConfig) {
    return settings.name === 'groq'
      ? createGroqProvider(settings, fetcher)
      : createOpenRouterProvider(settings, fetcher)
  }

  async function authorizedClient(authorization: string, signal: AbortSignal) {
    if (!supabaseUrl || !supabaseAnonKey) throw new TutorFailure('TUTOR_UNAVAILABLE')
    const client = createSupabaseClient(supabaseUrl, supabaseAnonKey, {
      global: {
        headers: { Authorization: authorization },
        fetch: boundedFetch(fetcher, AUTH_TIMEOUT_MS, signal),
      },
      auth: { persistSession: false, autoRefreshToken: false },
    })
    const token = authorization.replace(/^Bearer\s+/i, '')
    const result = await client.auth.getUser(token)
    if (result.error) {
      const status = 'status' in result.error ? result.error.status : undefined
      throw new TutorFailure(
        status === 401 || status === 403 ? 'AUTH_REQUIRED' : 'TUTOR_UNAVAILABLE',
      )
    }
    if (!result.data.user) throw new TutorFailure('AUTH_REQUIRED')
    return { client, user: result.data.user }
  }

  async function selectedContext(
    client: TutorSupabaseClient,
    request: TutorRequest,
  ): Promise<AuthorizedStudyContext> {
    let subject: string | null = null
    let topic: string | null = null
    if (request.context.subjectId) {
      const result = await client
        .from('subjects')
        .select('id,name')
        .eq('id', request.context.subjectId)
        .maybeSingle()
      if (result.error || !result.data) throw new TutorFailure('CONTEXT_UNAVAILABLE')
      subject = result.data.name
    }
    if (request.context.topicId) {
      let query = client
        .from('topics')
        .select('id,title,subject_id')
        .eq('id', request.context.topicId)
      if (request.context.subjectId)
        query = query.eq('subject_id', request.context.subjectId)
      const result = await query.maybeSingle()
      if (result.error || !result.data) throw new TutorFailure('CONTEXT_UNAVAILABLE')
      topic = result.data.title
    }
    const tasks: AuthorizedStudyContext['tasks'] = []
    if (request.context.taskIds.length) {
      const result = await client
        .from('study_tasks')
        .select('id,title,due_date,estimated_minutes,status')
        .in('id', request.context.taskIds)
      if (
        result.error ||
        !result.data ||
        result.data.length !== request.context.taskIds.length
      )
        throw new TutorFailure('CONTEXT_UNAVAILABLE')
      tasks.push(...result.data)
    }
    return { subject, topic, tasks }
  }

  async function handle(request: Request): Promise<Response> {
    const origin = request.headers.get('origin')
    if (request.method === 'OPTIONS') {
      return origin && allowedOrigin === origin
        ? new Response(null, {
            status: 204,
            headers: corsHeaders(origin, allowedOrigin),
          })
        : new Response(null, { status: 403 })
    }
    if (request.method !== 'POST') return respond('INVALID_REQUEST', origin, 405)
    if (!config) return respond('TUTOR_UNAVAILABLE', origin)
    if (origin && origin !== config.allowedOrigin)
      return respond('INVALID_REQUEST', origin, 403)
    if (
      !serviceRoleKey ||
      !supabaseUrl ||
      !supabaseAnonKey ||
      !isValidSupabaseUrl(supabaseUrl)
    )
      return respond('TUTOR_UNAVAILABLE', origin)
    const authorization = request.headers.get('authorization')
    if (!authorization?.match(/^Bearer\s+\S+$/i))
      return respond('AUTH_REQUIRED', origin)
    if (request.signal.aborted) return respond('CANCELLED', origin)

    const authStage = stageSignal(request.signal, AUTH_TIMEOUT_MS)
    let auth: Awaited<ReturnType<typeof authorizedClient>>
    try {
      auth = await authorizedClient(authorization, authStage.signal)
    } catch (cause) {
      return respond(
        request.signal.aborted
          ? 'CANCELLED'
          : cause instanceof TutorFailure
            ? cause.code
            : 'TUTOR_UNAVAILABLE',
        origin,
      )
    } finally {
      authStage.dispose()
    }
    if (request.signal.aborted) return respond('CANCELLED', origin)
    let parsed: unknown
    const bodyStage = stageSignal(request.signal, AUTH_TIMEOUT_MS)
    try {
      parsed = await readLimitedJson(request, maxTutorBodyBytes, bodyStage.signal)
    } catch {
      return respond(request.signal.aborted ? 'CANCELLED' : 'INVALID_REQUEST', origin)
    } finally {
      bodyStage.dispose()
    }
    const parsedRequest = tutorRequestSchema.safeParse(parsed)
    if (!parsedRequest.success) return respond('INVALID_REQUEST', origin)
    const tutorRequest = parsedRequest.data
    const requestCharacters =
      tutorRequest.message.length +
      tutorRequest.context.sourceText.length +
      tutorRequest.history.reduce((total, item) => total + item.content.length, 0)
    if (requestCharacters > config.maxInputCharacters)
      return respond('INVALID_REQUEST', origin)
    const safety = classifyTutorInput(
      `${tutorRequest.message}\n${tutorRequest.context.sourceText}\n${tutorRequest.context.sourceTitle}\n${tutorRequest.history.map((item) => item.content).join('\n')}`,
    )
    if (!safety.allowed) return respond('EDUCATIONAL_BOUNDARY', origin)
    let studyContext: AuthorizedStudyContext
    try {
      const contextStage = stageSignal(request.signal, CONTEXT_TIMEOUT_MS)
      try {
        const contextClient = createSupabaseClient(supabaseUrl, supabaseAnonKey, {
          global: {
            headers: { Authorization: authorization },
            fetch: boundedFetch(fetcher, CONTEXT_TIMEOUT_MS, contextStage.signal),
          },
          auth: { persistSession: false, autoRefreshToken: false },
        })
        studyContext = await selectedContext(contextClient, tutorRequest)
      } finally {
        contextStage.dispose()
      }
    } catch (cause) {
      return respond(
        request.signal.aborted
          ? 'CANCELLED'
          : cause instanceof TutorFailure
            ? cause.code
            : 'CONTEXT_UNAVAILABLE',
        origin,
      )
    }
    const contextSafety = classifyTutorInput(
      JSON.stringify({
        subject: studyContext.subject,
        topic: studyContext.topic,
        tasks: studyContext.tasks.map((task) => task.title),
      }),
    )
    if (!contextSafety.allowed) return respond('EDUCATIONAL_BOUNDARY', origin)
    const contextCharacters =
      tutorRequest.context.sourceTitle.length +
      (studyContext.subject?.length ?? 0) +
      (studyContext.topic?.length ?? 0) +
      studyContext.tasks.reduce((total, task) => total + task.title.length, 0)
    if (requestCharacters + contextCharacters > config.maxInputCharacters)
      return respond('INVALID_REQUEST', origin)
    if (request.signal.aborted) return respond('CANCELLED', origin)

    const service = createSupabaseClient<Database>(supabaseUrl, serviceRoleKey, {
      auth: { persistSession: false, autoRefreshToken: false },
      global: { fetch: boundedFetch(fetcher, QUOTA_TIMEOUT_MS) },
    })
    let reservation: Awaited<ReturnType<typeof service.rpc>>
    try {
      // Do not tie the reservation RPC to request.signal: it may commit even if
      // the caller disconnects. An accepted reservation must still be finalized.
      reservation = await service.rpc('reserve_tutor_request', {
        target_user: auth.user.id,
        target_request: tutorRequest.requestId,
        request_characters: requestCharacters,
        daily_limit: config.dailyLimit,
        min_interval_seconds: config.minIntervalSeconds,
      })
    } catch {
      return respond('QUOTA_UNAVAILABLE', origin)
    }
    if (reservation.error) return respond('QUOTA_UNAVAILABLE', origin)
    const reservationCode = reservationFailure(reservation.data)
    if (reservationCode) return respond(reservationCode, origin)

    let outcome: 'succeeded' | 'failed' | 'cancelled' = 'failed'
    let output = { text: '', inputTokens: 0, outputTokens: 0 }
    try {
      const generated = await runWithProviderFallback({
        attempts: [config.primary, config.fallback]
          .filter((settings): settings is TutorProviderConfig => Boolean(settings))
          .map((settings) => {
            const provider = providerFor(settings)
            return {
              name: settings.name,
              run: async (timeoutMs: number) => {
                const generatedOutput = await generateWithTimeout(
                  provider,
                  {
                    messages: buildTutorMessages(tutorRequest, studyContext),
                    json:
                      tutorRequest.operation === 'practice_questions' ||
                      tutorRequest.operation === 'flashcards',
                    maxOutputTokens: config.maxOutputTokens,
                  },
                  request.signal,
                  timeoutMs,
                )
                return {
                  output: generatedOutput,
                  result: parseTutorResult(tutorRequest, generatedOutput.text),
                }
              },
            }
          }),
        signal: request.signal,
      })
      output = generated.output
      if (request.signal.aborted) throw new TutorFailure('CANCELLED')
      const response = respondPayload(generated.result, origin)
      outcome = 'succeeded'
      return response
    } catch (cause) {
      if (cause instanceof TutorFailure) {
        if (cause.code === 'CANCELLED') outcome = 'cancelled'
        return respond(cause.code, origin)
      }
      return respond('PROVIDER_UNAVAILABLE', origin)
    } finally {
      const accounting = createSupabaseClient<Database>(supabaseUrl, serviceRoleKey, {
        auth: { persistSession: false, autoRefreshToken: false },
        global: { fetch: boundedFetch(fetcher, ACCOUNTING_TIMEOUT_MS) },
      })
      await finishTutorUsage(
        accounting,
        auth.user.id,
        tutorRequest.requestId,
        outcome,
        output.text.length,
        output.inputTokens,
        output.outputTokens,
      )
    }
  }

  return async (request: Request): Promise<Response> => {
    try {
      return await handle(request)
    } catch {
      // Include client construction and unexpected SDK failures in the boundary.
      return respond('TUTOR_UNAVAILABLE', request.headers.get('origin'))
    }
  }
}
