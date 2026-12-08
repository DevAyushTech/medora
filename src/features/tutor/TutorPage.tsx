import {
  BookOpen,
  Check,
  CheckCircle2,
  Copy,
  LoaderCircle,
  MessageCircleQuestion,
  RotateCcw,
  Search,
  Send,
  ShieldAlert,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'
import { useLocation, useSearchParams } from 'react-router-dom'

import { Button } from '../../components/ui/Button'
import { Card, CardContent, CardHeader } from '../../components/ui/Card'
import { ConfirmDialog } from '../../components/ui/ConfirmDialog'
import { DataState } from '../../components/ui/DataState'
import { ErrorMessage } from '../../components/ui/ErrorMessage'
import { Input } from '../../components/ui/Input'
import { Select } from '../../components/ui/Select'
import { Textarea } from '../../components/ui/Textarea'
import { useStudyWorkspace } from '../../hooks/useStudyWorkspace'
import { createFlashcard } from '../../lib/data/revision'
import {
  requestTutor,
  tutorErrorMessage,
  TutorRequestError,
} from '../../lib/data/tutor'
import { classifyTutorInput } from './safety'
import {
  fetchPubMedAbstract,
  searchPubMed,
  type ResearchSearchResult,
} from '../../lib/data/search'
import type {
  DraftFlashcard,
  TutorContext,
  TutorMessage,
  TutorOperation,
  TutorResult,
} from './contracts'

type DraftCardReview = DraftFlashcard & {
  id: string
  approved: boolean
}

const starterPrompts = [
  {
    label: 'Explain a difficult concept',
    operation: 'chat' as const,
    prompt:
      'Explain this concept from first principles and connect the mechanism to the key terms I should remember.',
  },
  {
    label: 'Compare two concepts',
    operation: 'chat' as const,
    prompt:
      'Compare these two related concepts in a clear table, then explain the most important difference.',
  },
  {
    label: 'Build a revision guide',
    operation: 'chat' as const,
    prompt:
      'Make a structured revision guide with definitions, mechanisms, common confusions, and a short recall checklist.',
  },
  {
    label: 'Ask practice questions',
    operation: 'practice_questions' as const,
    prompt:
      'Create a small set of practice questions to test my understanding of this topic.',
  },
  {
    label: 'Draft flashcards',
    operation: 'flashcards' as const,
    prompt:
      'Create focused draft flashcards for the core facts and mechanisms in this topic.',
  },
  {
    label: 'Explain terminology simply',
    operation: 'chat' as const,
    prompt:
      'Explain the important terminology in simpler language, while keeping the medical meaning precise.',
  },
  {
    label: 'Draft a revision plan',
    operation: 'revision_plan' as const,
    prompt:
      'Suggest a draft revision plan for the selected topic and deadline. Do not change my saved tasks.',
  },
]

const defaultContext: TutorContext = {
  subjectId: null,
  topicId: null,
  difficulty: 'first_year',
  format: 'detailed',
  questionCount: 4,
  sourceText: '',
  sourceTitle: '',
  taskIds: [],
  deadline: null,
}

function resultText(result: TutorResult) {
  if (result.operation === 'chat') return result.answer
  if (result.operation === 'practice_questions')
    return 'AI-generated practice questions are ready for review.'
  if (result.operation === 'revision_plan') return result.answer
  return `Draft flashcards are ready for your approval. ${result.sourceLabel}`
}

function DraftCardReviewPanel({
  cards,
  onChange,
  onSave,
  onDiscard,
  saving,
}: {
  cards: DraftCardReview[]
  onChange: (id: string, patch: Partial<DraftCardReview>) => void
  onSave: () => void
  onDiscard: () => void
  saving: boolean
}) {
  const approvedCount = cards.filter((card) => card.approved).length
  return (
    <Card className="border-muted-teal/30 bg-soft-teal/30">
      <CardHeader>
        <div className="flex items-start justify-between gap-4">
          <div>
            <h2 className="text-lg font-semibold text-clinical-navy">
              Review draft flashcards
            </h2>
            <p className="mt-1 text-sm leading-relaxed text-ink/60">
              Nothing is saved until you explicitly approve cards. Edit or reject
              anything that is not useful.
            </p>
          </div>
          <Sparkles className="size-5 shrink-0 text-muted-teal" />
        </div>
      </CardHeader>
      <CardContent className="space-y-4">
        {cards.map((card, index) => (
          <div
            className={`rounded-2xl border p-4 ${card.approved ? 'border-muted-teal/40 bg-white' : 'border-ink/10 bg-white/60 opacity-65'}`}
            key={card.id}
          >
            <div className="mb-3 flex items-center justify-between gap-3">
              <span className="text-xs font-semibold uppercase tracking-[0.14em] text-muted-teal">
                Draft {index + 1}
              </span>
              <Button
                aria-label={`${card.approved ? 'Reject' : 'Approve'} draft card ${index + 1}`}
                onClick={() => onChange(card.id, { approved: !card.approved })}
                variant="ghost"
              >
                {card.approved ? (
                  <CheckCircle2 className="size-4 text-muted-teal" />
                ) : (
                  <X className="size-4" />
                )}
              </Button>
            </div>
            <label
              className="block text-xs font-semibold uppercase tracking-[0.12em] text-ink/50"
              htmlFor={`${card.id}-front`}
            >
              Front
            </label>
            <Textarea
              className="mt-2"
              id={`${card.id}-front`}
              onChange={(event) => onChange(card.id, { front: event.target.value })}
              rows={2}
              value={card.front}
            />
            <label
              className="mt-3 block text-xs font-semibold uppercase tracking-[0.12em] text-ink/50"
              htmlFor={`${card.id}-back`}
            >
              Back
            </label>
            <Textarea
              className="mt-2"
              id={`${card.id}-back`}
              onChange={(event) => onChange(card.id, { back: event.target.value })}
              rows={3}
              value={card.back}
            />
          </div>
        ))}
        <div className="flex flex-wrap items-center gap-3">
          <Button disabled={approvedCount === 0 || saving} onClick={onSave}>
            <Check className="size-4" />{' '}
            {saving
              ? 'Saving…'
              : `Save ${approvedCount} approved card${approvedCount === 1 ? '' : 's'}`}
          </Button>
          <Button disabled={saving} onClick={onDiscard} variant="ghost">
            <Trash2 className="size-4" /> Discard drafts
          </Button>
        </div>
      </CardContent>
    </Card>
  )
}

export function TutorPage() {
  const workspace = useStudyWorkspace()
  const location = useLocation()
  const [searchParams] = useSearchParams()
  const [context, setContext] = useState<TutorContext>(defaultContext)
  const [operation, setOperation] = useState<TutorOperation>('chat')
  const [message, setMessage] = useState('')
  const [tutorTab, setTutorTab] = useState<'all' | 'conversation' | 'context'>('all')
  const [messages, setMessages] = useState<TutorMessage[]>([])
  const [error, setError] = useState('')
  const [lastRequest, setLastRequest] = useState<{
    message: string
    operation: TutorOperation
    context: TutorContext
  } | null>(null)
  const [pending, setPending] = useState(false)
  const [providerState, setProviderState] = useState<
    'unverified' | 'ready' | 'unavailable'
  >('unverified')
  const [draftCards, setDraftCards] = useState<DraftCardReview[]>([])
  const [savingCards, setSavingCards] = useState(false)
  const [libraryQuery, setLibraryQuery] = useState('')
  const [libraryResults, setLibraryResults] = useState<ResearchSearchResult[]>([])
  const [libraryLoading, setLibraryLoading] = useState(false)
  const [libraryError, setLibraryError] = useState('')
  const [attachedSource, setAttachedSource] = useState<{
    title: string
    url: string | null
  } | null>(null)
  const [artifactError, setArtifactError] = useState('')
  const [clearConfirmOpen, setClearConfirmOpen] = useState(false)
  const [revealedQuestions, setRevealedQuestions] = useState<Record<string, boolean>>(
    {},
  )
  const abortController = useRef<AbortController | null>(null)
  const composerRef = useRef<HTMLTextAreaElement | null>(null)
  const appliedQueryContext = useRef<string | null>(null)

  useEffect(() => {
    const routeState =
      location.state && typeof location.state === 'object'
        ? (location.state as Record<string, unknown>)
        : {}
    const queryContextKey = [
      searchParams.toString(),
      routeState.sourceTitle,
      routeState.sourceText,
      routeState.sourceUrl,
      routeState.prompt,
      routeState.operation,
    ]
      .map((value) => (typeof value === 'string' ? value : ''))
      .join('|')
    if (!workspace.data || appliedQueryContext.current === queryContextKey) return
    const requestedSubjectId = searchParams.get('subjectId') ?? ''
    const requestedTopicId = searchParams.get('topicId') ?? ''
    const subject = workspace.data.subjects.find(
      (item) => !item.archived && item.id === requestedSubjectId,
    )
    const topic = workspace.data.topics.find(
      (item) =>
        !item.archived &&
        item.id === requestedTopicId &&
        (!subject || item.subject_id === subject.id),
    )
    const requestedSourceText = (
      typeof routeState.sourceText === 'string'
        ? routeState.sourceText
        : (searchParams.get('sourceText') ?? '')
    ).slice(0, 8000)
    const requestedSourceTitle = (
      typeof routeState.sourceTitle === 'string'
        ? routeState.sourceTitle
        : (searchParams.get('sourceTitle') ?? '')
    ).slice(0, 160)
    const requestedSourceUrl =
      typeof routeState.sourceUrl === 'string'
        ? routeState.sourceUrl
        : (searchParams.get('sourceUrl') ?? '')
    const requestedPrompt = (
      typeof routeState.prompt === 'string'
        ? routeState.prompt
        : (searchParams.get('prompt') ?? '')
    ).slice(0, 1200)
    let safeSourceUrl: string | null = null
    try {
      const parsedSourceUrl = new URL(requestedSourceUrl)
      if (parsedSourceUrl.protocol === 'https:') safeSourceUrl = parsedSourceUrl.href
    } catch {
      safeSourceUrl = null
    }
    const requestedOperation =
      typeof routeState.operation === 'string'
        ? routeState.operation
        : searchParams.get('operation')
    const operation: TutorOperation =
      requestedOperation === 'practice_questions' ||
      requestedOperation === 'flashcards' ||
      requestedOperation === 'revision_plan' ||
      requestedOperation === 'chat'
        ? requestedOperation
        : 'chat'
    const starterMessage =
      operation === 'revision_plan'
        ? 'Draft a revision plan for this topic and my selected deadline. Do not change my saved tasks.'
        : operation === 'flashcards'
          ? 'Create focused draft flashcards for this topic.'
          : operation === 'practice_questions'
            ? 'Create practice questions for this topic.'
            : ''
    let active = true
    queueMicrotask(() => {
      if (!active) return
      setContext((current) => ({
        ...current,
        subjectId: topic?.subject_id ?? subject?.id ?? null,
        topicId: topic?.id ?? null,
      }))
      setOperation(operation)
      if (requestedSourceText) {
        setContext((current) => ({
          ...current,
          sourceText: requestedSourceText,
          sourceTitle: requestedSourceTitle || 'MEDORA learning-library reference',
        }))
        setAttachedSource({
          title: requestedSourceTitle || 'MEDORA learning-library reference',
          url: safeSourceUrl,
        })
      }
      if (requestedPrompt) setMessage(requestedPrompt)
      else if (starterMessage) setMessage(starterMessage)
      appliedQueryContext.current = queryContextKey
    })
    return () => {
      active = false
    }
  }, [location.state, searchParams, workspace.data])

  const selectedTopics = useMemo(
    () =>
      workspace.data?.topics.filter(
        (topic) =>
          !topic.archived &&
          workspace.data?.subjects.some(
            (subject) => subject.id === topic.subject_id && !subject.archived,
          ) &&
          (!context.subjectId || topic.subject_id === context.subjectId),
      ) ?? [],
    [context.subjectId, workspace.data?.subjects, workspace.data?.topics],
  )
  const selectedSubject = workspace.data?.subjects.find(
    (subject) => subject.id === context.subjectId,
  )
  const selectedTopic = workspace.data?.topics.find(
    (topic) => topic.id === context.topicId,
  )

  function updateContext(patch: Partial<TutorContext>) {
    setContext((current) => ({ ...current, ...patch }))
  }

  async function findLibrarySources() {
    const query = libraryQuery.trim()
    if (query.length < 2) {
      setLibraryError('Enter at least two characters to search PubMed.')
      return
    }
    setLibraryLoading(true)
    setLibraryError('')
    setLibraryResults([])
    try {
      setLibraryResults(await searchPubMed(query))
    } catch (cause) {
      setLibraryError(
        cause instanceof Error ? cause.message : 'PubMed search is unavailable.',
      )
    } finally {
      setLibraryLoading(false)
    }
  }

  async function attachLibrarySource(result: ResearchSearchResult) {
    setLibraryLoading(true)
    setLibraryError('')
    try {
      const source = await fetchPubMedAbstract(result.pmid)
      updateContext({
        sourceText: source.text,
        sourceTitle: `PubMed PMID ${source.pmid}: ${source.title.slice(0, 120)}`,
      })
      setAttachedSource({ title: source.title, url: source.url })
    } catch (cause) {
      setLibraryError(
        cause instanceof Error ? cause.message : 'This abstract could not be attached.',
      )
    } finally {
      setLibraryLoading(false)
    }
  }

  function applyStarter(starter: (typeof starterPrompts)[number]) {
    setOperation(starter.operation)
    setMessage(starter.prompt)
    setError('')
    composerRef.current?.focus()
  }

  function appendMessage(
    role: TutorMessage['role'],
    content: string,
    result?: TutorResult,
  ) {
    setMessages((current) => [
      ...current,
      { id: crypto.randomUUID(), role, content, result },
    ])
  }

  async function send(
    requestMessage = message,
    requestOperation = operation,
    requestContext = context,
    requestId?: string,
    isRetry = false,
  ) {
    const trimmed = requestMessage.trim()
    if (!trimmed || pending) return
    const safety = classifyTutorInput(
      `${trimmed}\n${requestContext.sourceText}\n${requestContext.sourceTitle}\n${messages.map((item) => item.content).join('\n')}`,
    )
    if (!safety.allowed) {
      setError(safety.message)
      return
    }
    setError('')
    setArtifactError('')
    const stableRequestId = requestId ?? crypto.randomUUID()
    setLastRequest({
      message: trimmed,
      operation: requestOperation,
      context: requestContext,
    })
    if (!isRetry) appendMessage('user', trimmed)
    setMessage('')
    setPending(true)
    const controller = new AbortController()
    abortController.current = controller
    try {
      const result = await requestTutor(
        {
          requestId: stableRequestId,
          operation: requestOperation,
          message: trimmed,
          context: requestContext,
          history: messages.slice(-6).map((item) => ({
            role: item.role === 'user' ? ('user' as const) : ('assistant' as const),
            content: item.content,
          })),
        },
        controller.signal,
      )
      setProviderState('ready')
      appendMessage('tutor', resultText(result), result)
      if (result.operation === 'flashcards') {
        setDraftCards(
          result.cards.map((card) => ({
            ...card,
            id: crypto.randomUUID(),
            approved: true,
          })),
        )
      }
    } catch (cause) {
      if (cause instanceof DOMException && cause.name === 'AbortError') {
        setError('Tutor request cancelled.')
      } else {
        if (
          cause instanceof TutorRequestError &&
          [
            'TUTOR_UNAVAILABLE',
            'NOT_ENABLED',
            'NETWORK_ERROR',
            'PROVIDER_AUTH',
            'PROVIDER_UNAVAILABLE',
          ].includes(cause.code)
        )
          setProviderState('unavailable')
        setError(
          tutorErrorMessage(
            cause,
            'The tutor could not answer. Your study workspace remains available.',
          ),
        )
      }
    } finally {
      abortController.current = null
      setPending(false)
    }
  }

  async function saveCards() {
    const approved = draftCards.filter((card) => card.approved)
    if (!approved.length) return
    setSavingCards(true)
    setArtifactError('')
    try {
      for (const card of approved) {
        await createFlashcard({
          id: card.id,
          front: card.front,
          back: card.back,
          subjectId: context.subjectId,
          topicId: context.subjectId ? context.topicId : null,
          tags: ['ai-draft'],
          flagged: false,
        })
        // Remove each persisted card immediately. If a later insert fails,
        // retrying only presents the cards that were not saved.
        setDraftCards((current) => current.filter((item) => item.id !== card.id))
      }
    } catch {
      setArtifactError(
        'Some cards could not be saved. The remaining drafts are still here for a safe retry.',
      )
    } finally {
      setSavingCards(false)
    }
  }

  function clearConversation() {
    abortController.current?.abort()
    setMessages([])
    setDraftCards([])
    setError('')
    setArtifactError('')
    setLastRequest(null)
    setRevealedQuestions({})
  }

  function requestClearConversation() {
    if (messages.length) setClearConfirmOpen(true)
    else clearConversation()
  }

  return (
    <DataState
      error={workspace.error}
      loading={workspace.status === 'loading'}
      onRetry={() => void workspace.reload()}
    >
      {workspace.data ? (
        <>
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.18em] text-muted-teal">
                Educational companion
              </p>
              <h1 className="mt-2 text-3xl font-semibold tracking-tight text-clinical-navy sm:text-4xl">
                Study it until it makes sense.
              </h1>
              <p className="mt-3 max-w-2xl text-sm leading-relaxed text-ink/65 sm:text-base">
                MEDORA explains MBBS concepts in clear English by default, helps you
                practise recall, and prepares editable study drafts. It is educational
                support—not clinical advice.
              </p>
            </div>
            <div
              className={`flex items-center gap-2 rounded-full px-3 py-2 text-xs font-semibold ${providerState === 'ready' ? 'bg-soft-teal text-clinical-navy' : providerState === 'unavailable' ? 'bg-red-50 text-red-900' : 'bg-medical-sage text-clinical-navy'}`}
            >
              <span
                className={`size-2 rounded-full ${providerState === 'ready' ? 'bg-muted-teal' : providerState === 'unavailable' ? 'bg-red-700' : 'bg-ink/30'}`}
              />
              {providerState === 'ready'
                ? 'Tutor connected'
                : providerState === 'unavailable'
                  ? 'Tutor unavailable'
                  : 'Available when requested'}
            </div>
          </div>

          <div
            className="mt-6 mb-4 flex flex-wrap gap-2"
            role="tablist"
            aria-label="Tutor sections"
          >
            <Button
              role="tab"
              aria-selected={tutorTab === 'all'}
              variant={tutorTab === 'all' ? 'primary' : 'secondary'}
              onClick={() => setTutorTab('all')}
            >
              All
            </Button>
            <Button
              role="tab"
              aria-selected={tutorTab === 'conversation'}
              variant={tutorTab === 'conversation' ? 'primary' : 'secondary'}
              onClick={() => setTutorTab('conversation')}
            >
              Tutor conversation
            </Button>
            <Button
              role="tab"
              aria-selected={tutorTab === 'context'}
              variant={tutorTab === 'context' ? 'primary' : 'secondary'}
              onClick={() => setTutorTab('context')}
            >
              Study context & sources
            </Button>
          </div>
          <div className="mt-4 grid min-w-0 gap-5 lg:grid-cols-[minmax(0,1fr)_18rem] xl:gap-6">
            <section
              aria-label="Tutor conversation"
              hidden={tutorTab !== 'all' && tutorTab !== 'conversation'}
              className="order-1 min-w-0"
            >
              <Card className="overflow-hidden">
                <CardHeader className="flex flex-row items-center justify-between gap-3 border-b border-ink/10">
                  <div>
                    <h2 className="text-lg font-semibold text-clinical-navy">
                      Tutor conversation
                    </h2>
                    <p className="mt-1 text-xs text-ink/55">
                      Session-only history · not stored by MEDORA
                    </p>
                  </div>
                  <div className="flex gap-1">
                    <Button
                      aria-label="Clear tutor conversation history"
                      onClick={requestClearConversation}
                      variant="ghost"
                    >
                      <Trash2 className="size-4" /> New conversation
                    </Button>
                  </div>
                </CardHeader>
                <CardContent
                  aria-busy={pending}
                  className="min-h-[24rem] space-y-5 p-4 sm:p-6"
                  role="log"
                  aria-live="polite"
                >
                  {!messages.length ? (
                    <div className="grid min-h-[20rem] place-items-center rounded-2xl border border-dashed border-ink/15 bg-warm-ivory/60 p-6 text-center">
                      <div className="max-w-md">
                        <MessageCircleQuestion className="mx-auto size-9 text-muted-teal" />
                        <h3 className="mt-4 text-lg font-semibold text-clinical-navy">
                          What are you working through?
                        </h3>
                        <p className="mt-2 text-sm leading-relaxed text-ink/60">
                          Choose a starter below or write a specific academic question.
                          Keep real patient details out of the conversation.
                        </p>
                      </div>
                    </div>
                  ) : (
                    messages.map((item) => (
                      <article
                        className={
                          item.role === 'user'
                            ? 'ml-auto max-w-[92%] rounded-2xl rounded-br-md bg-clinical-navy p-4 text-white sm:max-w-[80%]'
                            : 'max-w-[94%] rounded-2xl rounded-bl-md border border-ink/10 bg-warm-ivory p-4 sm:max-w-[88%]'
                        }
                        key={item.id}
                      >
                        <p className="text-[0.68rem] font-semibold uppercase tracking-[0.14em] opacity-65">
                          {item.role === 'user' ? 'You' : 'MEDORA tutor'}
                        </p>
                        <p className="mt-2 whitespace-pre-wrap text-sm leading-7">
                          {item.content}
                        </p>
                        {item.result &&
                          (item.result.operation === 'chat' ||
                            item.result.operation === 'revision_plan') && (
                            <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-current/10 pt-3 text-xs opacity-70">
                              <span>{item.result.sourceLabel}</span>
                              <Button
                                aria-label="Copy tutor response"
                                onClick={() => {
                                  if (
                                    item.result?.operation === 'chat' ||
                                    item.result?.operation === 'revision_plan'
                                  )
                                    void navigator.clipboard?.writeText(
                                      item.result.answer,
                                    )
                                }}
                                variant="ghost"
                              >
                                <Copy className="size-3.5" /> Copy
                              </Button>
                            </div>
                          )}
                        {item.result &&
                          item.result.operation === 'practice_questions' && (
                            <div className="mt-4 space-y-3 border-t border-ink/10 pt-4">
                              <p className="text-xs font-semibold text-muted-teal">
                                {item.result.sourceLabel}
                              </p>
                              {item.result.questions.map((question, index) => (
                                <div
                                  className="rounded-xl border border-ink/10 bg-white p-3"
                                  key={`${item.id}-${index}`}
                                >
                                  <p className="text-sm font-semibold text-clinical-navy">
                                    {index + 1}. {question.prompt}
                                  </p>
                                  <ol className="mt-2 space-y-1 text-sm text-ink/70">
                                    {question.options.map((option, optionIndex) => (
                                      <li key={`${item.id}-${index}-${optionIndex}`}>
                                        {String.fromCharCode(65 + optionIndex)}.{' '}
                                        {option}
                                      </li>
                                    ))}
                                  </ol>
                                  <Button
                                    aria-expanded={Boolean(
                                      revealedQuestions[`${item.id}-${index}`],
                                    )}
                                    onClick={() =>
                                      setRevealedQuestions((current) => ({
                                        ...current,
                                        [`${item.id}-${index}`]:
                                          !current[`${item.id}-${index}`],
                                      }))
                                    }
                                    variant="ghost"
                                  >
                                    {revealedQuestions[`${item.id}-${index}`]
                                      ? 'Hide answer'
                                      : 'Reveal answer'}
                                  </Button>
                                  {revealedQuestions[`${item.id}-${index}`] && (
                                    <p className="mt-2 text-sm leading-relaxed text-ink-muted">
                                      Answer: {question.options[question.correctIndex]}.{' '}
                                      {question.explanation}
                                    </p>
                                  )}
                                </div>
                              ))}
                              <p className="text-xs text-ink/50">
                                AI-generated practice material · not an official
                                university examination.
                              </p>
                            </div>
                          )}
                      </article>
                    ))
                  )}
                  {pending && (
                    <div
                      className="flex items-center gap-2 text-sm text-ink-muted"
                      role="status"
                    >
                      <LoaderCircle className="size-4 animate-spin motion-reduce:animate-none" />{' '}
                      Thinking through the request…
                    </div>
                  )}
                </CardContent>
              </Card>

              {draftCards.length > 0 && (
                <div className="mt-5">
                  <DraftCardReviewPanel
                    cards={draftCards}
                    onChange={(id, patch) =>
                      setDraftCards((current) =>
                        current.map((card) =>
                          card.id === id ? { ...card, ...patch } : card,
                        ),
                      )
                    }
                    onDiscard={() => setDraftCards([])}
                    onSave={() => void saveCards()}
                    saving={savingCards}
                  />
                </div>
              )}

              <form
                className="mt-5"
                onSubmit={(event) => {
                  event.preventDefault()
                  void send()
                }}
              >
                <Card>
                  <CardContent className="p-4 sm:p-5">
                    <Textarea
                      aria-label="Tutor message"
                      className="min-h-28"
                      disabled={pending}
                      maxLength={6000}
                      onChange={(event) => setMessage(event.target.value)}
                      placeholder="Ask an academic question…"
                      ref={composerRef}
                      value={message}
                    />
                    <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
                      <span className="text-xs text-ink/45">
                        {message.length}/6,000 characters
                      </span>
                      <div className="flex flex-wrap gap-2">
                        {pending && (
                          <Button
                            onClick={() => abortController.current?.abort()}
                            type="button"
                            variant="ghost"
                          >
                            <X className="size-4" /> Cancel
                          </Button>
                        )}
                        <Button disabled={pending || !message.trim()} type="submit">
                          <Send className="size-4" /> Send
                        </Button>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              </form>
              {error && (
                <div className="mt-4">
                  <ErrorMessage>{error}</ErrorMessage>
                </div>
              )}
              {error && lastRequest && !pending && (
                <Button
                  className="mt-3"
                  onClick={() =>
                    void send(
                      lastRequest.message,
                      lastRequest.operation,
                      lastRequest.context,
                      undefined,
                      true,
                    )
                  }
                  variant="secondary"
                >
                  <RotateCcw className="size-4" /> Retry request
                </Button>
              )}
              {artifactError && (
                <div className="mt-4">
                  <ErrorMessage>{artifactError}</ErrorMessage>
                </div>
              )}
            </section>

            <aside
              hidden={tutorTab !== 'all' && tutorTab !== 'context'}
<<<<<<< HEAD
              className="order-2 min-w-0 space-y-5"
=======
              className="order-1 space-y-5 xl:order-2"
>>>>>>> origin/main
            >
              <Card>
                <CardHeader>
                  <h2 className="text-sm font-semibold uppercase tracking-[0.14em] text-clinical-navy">
                    Start somewhere
                  </h2>
                </CardHeader>
                <CardContent className="space-y-2">
                  {starterPrompts.map((starter) => (
                    <Button
                      className="w-full justify-start text-left"
                      key={starter.label}
                      onClick={() => applyStarter(starter)}
                      variant="ghost"
                    >
                      <Sparkles className="size-4 shrink-0 text-muted-teal" />{' '}
                      {starter.label}
                    </Button>
                  ))}
                </CardContent>
              </Card>
              <Card>
                <CardHeader>
                  <h2 className="text-sm font-semibold uppercase tracking-[0.14em] text-clinical-navy">
                    Study context
                  </h2>
                  <p className="mt-1 text-xs leading-relaxed text-ink/55">
                    Only the selected context and any text you explicitly paste can be
                    sent to the configured tutor server.
                  </p>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="rounded-2xl border border-border bg-warm-ivory/70 p-4">
                    <div className="flex items-start gap-2">
                      <BookOpen className="mt-0.5 size-4 shrink-0 text-muted-teal" />
                      <div>
                        <h3 className="text-sm font-semibold text-clinical-navy">
                          Find a source in the medical library
                        </h3>
                        <p className="mt-1 text-xs leading-relaxed text-ink-muted">
                          Search PubMed, then choose an article to attach its abstract
                          as source [S1]. Your search phrase goes to NCBI; the selected
                          abstract is sent to the tutor only when you send your
                          question.
                        </p>
                      </div>
                    </div>
                    <div className="mt-3 space-y-2">
                      <Input
                        label="PubMed topic"
                        onChange={(event) => setLibraryQuery(event.target.value)}
                        placeholder="e.g. cardiac action potential"
                        value={libraryQuery}
                      />
                      <Button
                        className="w-full"
                        disabled={libraryLoading}
                        onClick={() => void findLibrarySources()}
                        type="button"
                        variant="secondary"
                      >
                        {libraryLoading ? (
                          <LoaderCircle className="size-4 animate-spin" />
                        ) : (
                          <Search className="size-4" />
                        )}
                        Search PubMed
                      </Button>
                    </div>
                    {libraryError ? (
                      <p role="alert" className="mt-2 text-xs text-red-800">
                        {libraryError}
                      </p>
                    ) : null}
                    {libraryResults.length ? (
                      <div className="mt-3 space-y-2">
                        {libraryResults.map((result) => (
                          <div
                            key={result.id}
                            className="rounded-xl border border-border bg-white p-3"
                          >
                            <p className="text-sm font-semibold leading-snug text-clinical-navy">
                              {result.title}
                            </p>
                            <p className="mt-1 text-xs leading-relaxed text-ink-muted">
                              {result.detail} · {result.year}
                            </p>
                            <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
                              <a
                                href={result.href}
                                target="_blank"
                                rel="noreferrer"
                                className="text-xs font-semibold text-muted-teal underline-offset-4 hover:underline"
                              >
                                View record · PMID {result.pmid}
                              </a>
                              <Button
                                className="min-h-9 px-3 text-xs"
                                disabled={libraryLoading}
                                onClick={() => void attachLibrarySource(result)}
                                type="button"
                              >
                                Attach abstract
                              </Button>
                            </div>
                          </div>
                        ))}
                      </div>
                    ) : null}
                    {attachedSource ? (
                      <div className="mt-3 flex items-start justify-between gap-2 rounded-xl border border-muted-teal/30 bg-soft-teal/40 p-3">
                        <div className="min-w-0">
                          <p className="text-xs font-semibold text-clinical-navy">
                            Source attached as [S1]
                          </p>
                          {attachedSource.url ? (
                            <a
                              href={attachedSource.url}
                              target="_blank"
                              rel="noreferrer"
                              className="mt-1 block break-words text-xs text-muted-teal underline-offset-4 hover:underline"
                            >
                              {attachedSource.title}
                            </a>
                          ) : (
                            <p className="mt-1 text-xs leading-relaxed text-ink-muted">
                              {attachedSource.title} · private library excerpt
                            </p>
                          )}
                        </div>
                        <Button
                          className="min-h-8 px-2 text-xs"
                          type="button"
                          variant="ghost"
                          onClick={() => {
                            setAttachedSource(null)
                            updateContext({ sourceText: '', sourceTitle: '' })
                          }}
                        >
                          Remove
                        </Button>
                      </div>
                    ) : null}
                  </div>
                  <Select
                    label="Subject (optional)"
                    onChange={(event) =>
                      updateContext({
                        subjectId: event.target.value || null,
                        topicId: null,
                      })
                    }
                    value={context.subjectId ?? ''}
                  >
                    <option value="">No subject selected</option>
                    {workspace.data.subjects
                      .filter((subject) => !subject.archived)
                      .map((subject) => (
                        <option key={subject.id} value={subject.id}>
                          {subject.name}
                        </option>
                      ))}
                  </Select>
                  <Select
                    label="Topic (optional)"
                    onChange={(event) => {
                      const nextTopicId = event.target.value || null
                      const nextTopic = workspace.data?.topics.find(
                        (topic) => topic.id === nextTopicId,
                      )
                      updateContext({
                        topicId: nextTopicId,
                        subjectId: nextTopic?.subject_id ?? context.subjectId,
                      })
                    }}
                    value={context.topicId ?? ''}
                  >
                    <option value="">No topic selected</option>
                    {selectedTopics.map((topic) => (
                      <option key={topic.id} value={topic.id}>
                        {topic.title}
                      </option>
                    ))}
                  </Select>
                  <Select
                    label="Explanation level"
                    onChange={(event) =>
                      updateContext({
                        difficulty: event.target.value as TutorContext['difficulty'],
                      })
                    }
                    value={context.difficulty}
                  >
                    <option value="first_year">First-year MBBS</option>
                    <option value="gentle">Gentle introduction</option>
                    <option value="exam_review">Exam review</option>
                  </Select>
                  <Select
                    label="Response format"
                    onChange={(event) =>
                      updateContext({
                        format: event.target.value as TutorContext['format'],
                      })
                    }
                    value={context.format}
                  >
                    <option value="detailed">Detailed explanation</option>
                    <option value="concise">Concise explanation</option>
                    <option value="comparison">Comparison table</option>
                    <option value="revision">Revision guide</option>
                  </Select>
                  <Select
                    label="Practice count"
                    onChange={(event) =>
                      updateContext({ questionCount: Number(event.target.value) })
                    }
                    value={String(context.questionCount)}
                  >
                    {[2, 3, 4, 5, 6, 8].map((count) => (
                      <option key={count} value={count}>
                        {count} items
                      </option>
                    ))}
                  </Select>
                  <Input
                    hint="Used only when you ask for a draft revision plan. MEDORA will not create or edit tasks."
                    label="Optional revision deadline"
                    onChange={(event) =>
                      updateContext({ deadline: event.target.value || null })
                    }
                    type="date"
                    value={context.deadline ?? ''}
                  />
                  <Select
                    hint="Optional. Hold Ctrl/Cmd to choose up to five saved tasks."
                    label="Tasks for a draft plan"
                    multiple
                    onChange={(event) =>
                      updateContext({
                        taskIds: Array.from(event.target.selectedOptions)
                          .map((option) => option.value)
                          .slice(0, 5),
                      })
                    }
                    size={Math.min(5, Math.max(2, workspace.data.tasks.length))}
                    value={context.taskIds}
                  >
                    {workspace.data.tasks.map((task) => (
                      <option key={task.id} value={task.id}>
                        {task.title}
                      </option>
                    ))}
                  </Select>
                  <Textarea
                    label="Optional supplied study material"
                    hint="Preview it here before sending. Do not paste patient records or copyrighted material you do not have permission to use."
                    maxLength={12000}
                    onChange={(event) => {
                      updateContext({ sourceText: event.target.value })
                      setAttachedSource(null)
                    }}
                    rows={5}
                    value={context.sourceText}
                  />
                  <Input
                    hint="Optional label for text you paste manually. PubMed sources selected above are labelled automatically."
                    label="Source label (optional)"
                    maxLength={160}
                    onChange={(event) =>
                      updateContext({ sourceTitle: event.target.value })
                    }
                    placeholder="e.g. My lecture excerpt"
                    value={context.sourceTitle}
                  />
                  <div className="rounded-xl border border-ink/10 bg-warm-ivory/70 p-3 text-xs leading-relaxed text-ink/60">
                    <p className="font-semibold text-clinical-navy">Sending preview</p>
                    <p className="mt-1">
                      {selectedSubject
                        ? `Subject: ${selectedSubject.name}`
                        : 'No subject'}
                      {selectedTopic ? ` · Topic: ${selectedTopic.title}` : ''} ·{' '}
                      {context.sourceText.length} supplied characters
                    </p>
                  </div>
                </CardContent>
              </Card>
              <Card className="border-clinical-navy/10 bg-clinical-navy text-white">
                <CardContent className="p-5">
                  <div className="flex items-start gap-3">
                    <ShieldAlert className="mt-0.5 size-5 shrink-0 text-soft-teal" />
                    <div>
                      <h2 className="font-semibold">Educational boundary</h2>
                      <p className="mt-2 text-xs leading-relaxed text-white/75">
                        Do not share patient names, images, record numbers, or contact
                        details. The tutor cannot diagnose, prescribe, give personal
                        doses, or direct real patient care.
                      </p>
                    </div>
                  </div>
                </CardContent>
              </Card>
              {providerState === 'unavailable' && (
                <Card className="border-red-900/15 bg-red-50">
                  <CardContent className="p-5">
                    <div className="flex items-start gap-3">
                      <BookOpen className="mt-0.5 size-5 shrink-0 text-red-800" />
                      <p className="text-sm leading-relaxed text-red-950">
                        The tutor server or provider is not configured. Your flashcards,
                        quizzes, planner, and your saved study progress remain
                        available.
                      </p>
                    </div>
                  </CardContent>
                </Card>
              )}
            </aside>
          </div>
          <ConfirmDialog
            confirmLabel="Start new conversation"
            description="This clears the session-only tutor conversation. Saved flashcards and other study records are not affected."
            onCancel={() => setClearConfirmOpen(false)}
            onConfirm={() => {
              setClearConfirmOpen(false)
              clearConversation()
            }}
            open={clearConfirmOpen}
            title="Start a new tutor conversation?"
          />
        </>
      ) : null}
    </DataState>
  )
}
