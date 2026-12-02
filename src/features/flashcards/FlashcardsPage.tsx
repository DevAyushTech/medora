import {
  BookOpen,
  Flag,
  LoaderCircle,
  Pencil,
  Plus,
  Search,
  Shuffle,
  Sparkles,
  Trash2,
} from 'lucide-react'
import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type FormEvent,
} from 'react'
import { Link, useSearchParams } from 'react-router-dom'

import { Button } from '../../components/ui/Button'
import { Card, CardContent, CardHeader } from '../../components/ui/Card'
import { ConfirmDialog } from '../../components/ui/ConfirmDialog'
import { DataState, NoRecords } from '../../components/ui/DataState'
import { ErrorMessage } from '../../components/ui/ErrorMessage'
import { Input } from '../../components/ui/Input'
import { PageHeading } from '../../components/ui/PageHeading'
import { Select } from '../../components/ui/Select'
import { StatusBadge } from '../../components/ui/StatusBadge'
import { Textarea } from '../../components/ui/Textarea'
import { useStudyWorkspace } from '../../hooks/useStudyWorkspace'
import { useNow } from '../../hooks/useNow'
import { localDateTimeParts } from '../../lib/date'
import {
  requestTutor,
  TutorRequestError,
  tutorErrorMessage,
} from '../../lib/data/tutor'
import type { DraftFlashcard } from '../tutor/contracts'
import { cardStatus } from './format'
import {
  createFlashcard,
  deleteFlashcard,
  flashcardInputSchema,
  listFlashcards,
  safeRevisionError,
  toggleFlashcardFlag,
  updateFlashcard,
} from '../../lib/data/revision'
import type { Flashcard } from '../../types/database'

type FlashcardForm = {
  front: string
  back: string
  subjectId: string
  topicId: string
  tags: string
  flagged: boolean
}
type AiDraftCard = DraftFlashcard & { id: string; approved: boolean }
type AiDifficulty = 'first_year' | 'gentle' | 'exam_review'
type AiGenerationContext = {
  subjectId: string | null
  subjectLabel: string
  topicId: string | null
  topicLabel: string
  topic: string
  count: number
  difficulty: AiDifficulty
}
type AiGenerationAttempt = {
  context: AiGenerationContext
  retryable: boolean
}
type AiSaveProgress = {
  completed: number
  total: number
}
const blankForm: FlashcardForm = {
  front: '',
  back: '',
  subjectId: '',
  topicId: '',
  tags: '',
  flagged: false,
}

export function FlashcardsPage() {
  const workspace = useStudyWorkspace()
  const [searchParams] = useSearchParams()
  const now = useNow()
  const [cards, setCards] = useState<Flashcard[]>([])
  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>('loading')
  const [hasLoaded, setHasLoaded] = useState(false)
  const [error, setError] = useState('')
  const [form, setForm] = useState(blankForm)
  const [editingId, setEditingId] = useState<string | null>(null)
  const [formError, setFormError] = useState('')
  const [sectionTab, setSectionTab] = useState<'all' | 'library' | 'create'>('all')
  const [composer, setComposer] = useState<'manual' | 'ai' | null>(() =>
    searchParams.get('generate') === '1' ? 'ai' : null,
  )
  const [query, setQuery] = useState('')
  const [reviewFilter, setReviewFilter] = useState<'all' | 'new' | 'due' | 'reviewed'>(
    'all',
  )
  const [subjectFilter, setSubjectFilter] = useState('all')
  const [shuffleOrder, setShuffleOrder] = useState<string[] | null>(null)
  const [pending, setPending] = useState(false)
  const [deleteId, setDeleteId] = useState<string | null>(null)
  const [replaceCard, setReplaceCard] = useState<Flashcard | null>(null)
  const [aiTopic, setAiTopic] = useState('')
  const [aiSubjectId, setAiSubjectId] = useState('')
  const [aiTopicId, setAiTopicId] = useState('')
  const [aiCount, setAiCount] = useState('4')
  const [aiDifficulty, setAiDifficulty] = useState<AiDifficulty>('first_year')
  const [aiDrafts, setAiDrafts] = useState<AiDraftCard[]>([])
  const [aiDraftContext, setAiDraftContext] = useState<AiGenerationContext | null>(null)
  const [aiPending, setAiPending] = useState(false)
  const [aiSaving, setAiSaving] = useState(false)
  const [aiError, setAiError] = useState('')
  const [aiSaveError, setAiSaveError] = useState('')
  const [aiSaveSuccess, setAiSaveSuccess] = useState('')
  const [aiSaveProgress, setAiSaveProgress] = useState<AiSaveProgress | null>(null)
  const [lastAiRequest, setLastAiRequest] = useState<AiGenerationAttempt | null>(null)
  const [aiAttemptedIds, setAiAttemptedIds] = useState<string[]>([])
  const aiAbortController = useRef<AbortController | null>(null)
  const aiGenerationInFlight = useRef(false)
  const aiSaveInFlight = useRef(false)
  const manualInFlight = useRef(false)
  const manualCardId = useRef<string | null>(null)
  const formBaseline = useRef(blankForm)
  const mountedRef = useRef(true)
  const appliedQueryContext = useRef<string | null>(null)
  const timezone = workspace.data?.preferences.timezone ?? 'UTC'
  const today = localDateTimeParts(now, timezone).date

  const load = useCallback(async () => {
    setStatus('loading')
    setError('')
    try {
      const result = await listFlashcards()
      if (!mountedRef.current) return
      setCards(result)
      setHasLoaded(true)
      setShuffleOrder(null)
      setStatus('ready')
    } catch (cause) {
      if (!mountedRef.current) return
      setStatus('error')
      setError(safeRevisionError(cause, 'Flashcards could not be loaded.'))
    }
  }, [])
  useEffect(() => {
    let active = true
    queueMicrotask(() => {
      if (active) void load()
    })
    return () => {
      active = false
    }
  }, [load])

  useEffect(() => {
    mountedRef.current = true
    return () => {
      mountedRef.current = false
      aiAbortController.current?.abort()
    }
  }, [])

  useEffect(() => {
    const queryContextKey = searchParams.toString()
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
        workspace.data?.subjects.some(
          (parent) => parent.id === item.subject_id && !parent.archived,
        ) &&
        (!subject || item.subject_id === subject.id),
    )
    const resolvedSubjectId = topic?.subject_id ?? subject?.id ?? ''
    const resolvedTopicId = topic?.id ?? ''
    let active = true
    queueMicrotask(() => {
      if (!active) return
      setForm((current) => {
        const nextForm = {
          ...current,
          subjectId: resolvedSubjectId,
          topicId: resolvedTopicId,
        }
        formBaseline.current = nextForm
        return nextForm
      })
      setAiSubjectId(resolvedSubjectId)
      setAiTopicId(resolvedTopicId)
      if (searchParams.get('generate') === '1') setComposer('ai')
      appliedQueryContext.current = queryContextKey
    })
    return () => {
      active = false
    }
  }, [searchParams, workspace.data])

  const topics =
    workspace.data?.topics.filter(
      (topic) =>
        !topic.archived && (!form.subjectId || topic.subject_id === form.subjectId),
    ) ?? []
  const filteredCards = useMemo(() => {
    const filtered = cards.filter((card) => {
      const text = `${card.front} ${card.back} ${card.tags.join(' ')}`.toLowerCase()
      const matchesQuery = !query.trim() || text.includes(query.trim().toLowerCase())
      const matchesReview =
        reviewFilter === 'all' || cardStatus(card, today) === reviewFilter
      const matchesSubject =
        subjectFilter === 'all' || card.subject_id === subjectFilter
      return matchesQuery && matchesReview && matchesSubject
    })
    if (!shuffleOrder) return filtered
    const order = new Map(shuffleOrder.map((id, index) => [id, index]))
    return [...filtered].sort(
      (left, right) =>
        (order.get(left.id) ?? Number.MAX_SAFE_INTEGER) -
        (order.get(right.id) ?? Number.MAX_SAFE_INTEGER),
    )
  }, [cards, query, reviewFilter, shuffleOrder, subjectFilter, today])
  const subjectLabels = useMemo(
    () =>
      new Map(
        (workspace.data?.subjects ?? []).map((subject) => [subject.id, subject.name]),
      ),
    [workspace.data?.subjects],
  )
  const topicLabels = useMemo(
    () =>
      new Map((workspace.data?.topics ?? []).map((topic) => [topic.id, topic.title])),
    [workspace.data?.topics],
  )

  function editCard(card: Flashcard) {
    if (manualInFlight.current) return
    if (JSON.stringify(form) !== JSON.stringify(formBaseline.current)) {
      setReplaceCard(card)
      return
    }
    openCardEditor(card)
  }
  function openCardEditor(card: Flashcard) {
    setComposer('manual')
    setEditingId(card.id)
    const nextForm = {
      front: card.front,
      back: card.back,
      subjectId: card.subject_id ?? '',
      topicId: card.topic_id ?? '',
      tags: card.tags.join(', '),
      flagged: card.flagged,
    }
    setForm(nextForm)
    formBaseline.current = nextForm
    setFormError('')
    window.scrollTo({
      top: 0,
      behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches
        ? 'auto'
        : 'smooth',
    })
  }
  function resetForm() {
    setEditingId(null)
    setForm(blankForm)
    formBaseline.current = blankForm
    manualCardId.current = null
    setFormError('')
  }
  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (manualInFlight.current) return
    manualInFlight.current = true
    setPending(true)
    setFormError('')
    try {
      const input = {
        front: form.front,
        back: form.back,
        subjectId: form.subjectId || null,
        topicId: form.topicId || null,
        tags: form.tags
          .split(',')
          .map((tag) => tag.trim())
          .filter(Boolean),
        flagged: form.flagged,
      }
      if (editingId) await updateFlashcard(editingId, input)
      else {
        manualCardId.current ??= crypto.randomUUID()
        await createFlashcard({ ...input, id: manualCardId.current })
      }
      resetForm()
      setComposer(null)
      await load()
    } catch (cause) {
      setFormError(safeRevisionError(cause, 'Flashcard could not be saved.'))
    } finally {
      manualInFlight.current = false
      setPending(false)
    }
  }
  async function remove() {
    if (!deleteId || manualInFlight.current) return
    manualInFlight.current = true
    setPending(true)
    try {
      await deleteFlashcard(deleteId)
      setDeleteId(null)
      await load()
    } catch (cause) {
      setFormError(safeRevisionError(cause, 'Flashcard could not be deleted.'))
    } finally {
      manualInFlight.current = false
      setPending(false)
    }
  }
  async function flag(card: Flashcard) {
    try {
      await toggleFlashcardFlag(card.id, !card.flagged)
      setCards((current) =>
        current.map((item) =>
          item.id === card.id ? { ...item, flagged: !item.flagged } : item,
        ),
      )
    } catch (cause) {
      setError(safeRevisionError(cause, 'The flag could not be updated.'))
    }
  }

  const aiTopics =
    workspace.data?.topics.filter(
      (topic) =>
        !topic.archived &&
        (!aiSubjectId || topic.subject_id === aiSubjectId) &&
        workspace.data?.subjects.some(
          (subject) => subject.id === topic.subject_id && !subject.archived,
        ),
    ) ?? []

  function readAiContext(): AiGenerationContext | null {
    const selectedSubject = workspace.data?.subjects.find(
      (subject) => !subject.archived && subject.id === aiSubjectId,
    )
    const selectedTopic = aiTopics.find((topic) => topic.id === aiTopicId)
    const topic = aiTopic.trim() || selectedTopic?.title || ''
    const count = Number(aiCount)
    if ((aiSubjectId && !selectedSubject) || (aiTopicId && !selectedTopic)) {
      setAiError('Choose an available subject and topic, or use a typed topic.')
      return null
    }
    if (!topic) {
      setAiError('Enter a topic or choose a saved topic before generating cards.')
      return null
    }
    if (!Number.isInteger(count) || count < 1 || count > 8) {
      setAiError('Choose between 1 and 8 cards.')
      return null
    }
    const subjectId = selectedTopic?.subject_id ?? selectedSubject?.id ?? null
    return {
      subjectId,
      subjectLabel:
        workspace.data?.subjects.find((subject) => subject.id === subjectId)?.name ??
        'Standalone cards',
      topicId: selectedTopic?.subject_id === subjectId ? selectedTopic.id : null,
      topicLabel: selectedTopic?.title ?? 'Typed topic',
      topic,
      count,
      difficulty: aiDifficulty,
    }
  }

  function canRetryGeneration(cause: unknown) {
    return (
      cause instanceof TutorRequestError &&
      cause.retryable &&
      [
        'NETWORK_ERROR',
        'MALFORMED_RESPONSE',
        'BUSY',
        'PROVIDER_BUSY',
        'PROVIDER_UNAVAILABLE',
        'TIMEOUT',
        'QUOTA_UNAVAILABLE',
      ].includes(cause.code)
    )
  }

  function discardAiDrafts() {
    if (aiSaveInFlight.current) return
    setAiDrafts([])
    setAiDraftContext(null)
    setAiSaveProgress(null)
    setAiSaveError('')
    setAiSaveSuccess('')
    setAiAttemptedIds([])
  }

  function cancelAiGeneration() {
    aiAbortController.current?.abort()
    aiAbortController.current = null
    aiGenerationInFlight.current = false
    setAiPending(false)
    setAiError('Flashcard generation cancelled.')
    setLastAiRequest(null)
  }

  async function generateAiCards(requestContext?: AiGenerationContext) {
    if (aiGenerationInFlight.current || aiSaveInFlight.current) return
    if (aiDrafts.length) {
      setComposer('ai')
      setAiError('Review or discard the current AI drafts before generating again.')
      return
    }
    const context = requestContext ?? readAiContext()
    if (!context) return
    aiGenerationInFlight.current = true
    setAiPending(true)
    setAiError('')
    setAiSaveError('')
    setAiSaveSuccess('')
    setAiSaveProgress(null)
    setAiAttemptedIds([])
    setLastAiRequest({ context, retryable: false })
    const controller = new AbortController()
    aiAbortController.current = controller
    try {
      const result = await requestTutor(
        {
          requestId: crypto.randomUUID(),
          operation: 'flashcards',
          message: `Create focused MBBS-level flashcards for the topic: ${context.topic}. Cover core definitions, mechanisms, and common confusions.`,
          context: {
            subjectId: context.subjectId,
            topicId: context.topicId,
            difficulty: context.difficulty,
            format: 'revision',
            questionCount: context.count,
            sourceText: '',
            sourceTitle: context.topic.slice(0, 160),
            taskIds: [],
            deadline: null,
          },
          history: [],
        },
        controller.signal,
      )
      if (controller.signal.aborted || !mountedRef.current) return
      if (result.operation !== 'flashcards') throw new Error('Unexpected tutor result.')
      setAiDrafts(
        result.cards.map((card) => ({
          ...card,
          id: crypto.randomUUID(),
          approved: true,
        })),
      )
      setAiDraftContext(context)
      setLastAiRequest({ context, retryable: false })
    } catch (cause) {
      if (!mountedRef.current || aiAbortController.current !== controller) return
      const retryable = !controller.signal.aborted && canRetryGeneration(cause)
      setAiError(
        controller.signal.aborted
          ? 'Flashcard generation cancelled.'
          : tutorErrorMessage(cause, 'AI flashcards could not be generated.'),
      )
      setLastAiRequest({ context, retryable })
    } finally {
      if (aiAbortController.current === controller) {
        aiAbortController.current = null
        aiGenerationInFlight.current = false
        if (mountedRef.current) setAiPending(false)
      }
    }
  }

  async function saveAiCards() {
    if (aiSaveInFlight.current || aiSaving) return
    const approved = aiDrafts.filter((card) => card.approved)
    const context = aiDraftContext
    if (!approved.length || !context) return
    const inputs = approved.map((card) => ({
      id: card.id,
      front: card.front,
      back: card.back,
      subjectId: context.subjectId,
      topicId: context.topicId,
      tags: ['ai-draft'],
      flagged: false,
    }))
    for (const input of inputs) {
      const validation = flashcardInputSchema.safeParse(input)
      if (!validation.success) {
        setAiSaveError(
          safeRevisionError(validation.error, 'Check the approved drafts.'),
        )
        return
      }
    }
    aiSaveInFlight.current = true
    setAiAttemptedIds((current) => [
      ...new Set([...current, ...approved.map((card) => card.id)]),
    ])
    setAiSaving(true)
    setAiError('')
    setAiSaveError('')
    setAiSaveSuccess('')
    const total = (aiSaveProgress?.completed ?? 0) + approved.length
    let completed = aiSaveProgress?.completed ?? 0
    setAiSaveProgress({ completed, total })
    try {
      for (const card of inputs) {
        if (!mountedRef.current) return
        const saved = await createFlashcard(card)
        completed += 1
        if (mountedRef.current) {
          setAiDrafts((current) => current.filter((item) => item.id !== card.id))
          setCards((current) => [
            saved,
            ...current.filter((item) => item.id !== saved.id),
          ])
          setAiSaveProgress({ completed, total })
        }
      }
      if (!mountedRef.current) return
      const remaining = aiDrafts.filter(
        (card) => !approved.some((item) => item.id === card.id),
      )
      if (!remaining.length) setAiDraftContext(null)
      setAiSaveSuccess(
        `${completed} ${completed === 1 ? 'card' : 'cards'} saved to ${context.subjectLabel}.`,
      )
      setAiSaveProgress(null)
      await load()
    } catch (cause) {
      if (mountedRef.current) {
        setAiSaveError(
          safeRevisionError(
            cause,
            'Some cards could not be saved. The remaining drafts are still here for a safe retry.',
          ),
        )
      }
    } finally {
      aiSaveInFlight.current = false
      if (mountedRef.current) setAiSaving(false)
    }
  }

  function openManualCreation() {
    setComposer('manual')
    queueMicrotask(() => document.getElementById('front-prompt')?.focus())
  }

  return (
    <DataState
      error={error || workspace.error}
      loading={status === 'loading' || workspace.status === 'loading'}
      onRetry={() => {
        void load()
        void workspace.reload()
      }}
    >
      {(hasLoaded || status === 'ready') && workspace.data ? (
        <>
          <PageHeading
            compact
            description="Your first-year revision deck is already loaded. Review the ready-made cards or generate focused extras from any topic."
            eyebrow="Flashcard library"
            title="Remember what matters."
          />
          <div className="mb-6 flex flex-wrap gap-3">
            <Link
              className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-clinical-navy px-4 py-2.5 text-sm font-semibold text-white"
              to="/app/flashcards/review"
            >
              <BookOpen className="size-4" /> Review due cards
            </Link>
            <Button
              variant="secondary"
              onClick={() => {
                setShuffleOrder(
                  [...filteredCards]
                    .sort(() => Math.random() - 0.5)
                    .map((card) => card.id),
                )
              }}
            >
              <Shuffle className="size-4" /> Shuffle library
            </Button>
          </div>
          <div
            className="mb-4 flex flex-wrap gap-2"
            role="tablist"
            aria-label="Flashcard sections"
          >
            <Button
              role="tab"
              aria-selected={sectionTab === 'all'}
              variant={sectionTab === 'all' ? 'primary' : 'secondary'}
              onClick={() => setSectionTab('all')}
            >
              All
            </Button>
            <Button
              role="tab"
              aria-selected={sectionTab === 'library'}
              variant={sectionTab === 'library' ? 'primary' : 'secondary'}
              onClick={() => setSectionTab('library')}
            >
              Card library
            </Button>
            <Button
              role="tab"
              aria-selected={sectionTab === 'create'}
              variant={sectionTab === 'create' ? 'primary' : 'secondary'}
              onClick={() => setSectionTab('create')}
            >
              Create cards
            </Button>
          </div>
          <div hidden={sectionTab !== 'all' && sectionTab !== 'create'}>
            <Card className="mb-6 border-muted-teal/30 bg-soft-teal/20">
              <CardContent className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                <div className="min-w-0">
                  <h2 className="text-lg font-semibold text-clinical-navy">
                    Add to your library
                  </h2>
                  <p className="mt-1 text-sm text-ink-muted">
                    Your saved cards stay visible while you choose a focused way to add
                    more.
                  </p>
                </div>
                <div
                  aria-label="Card creation modes"
                  className="flex flex-wrap gap-2"
                  role="group"
                >
                  <Button
                    aria-controls="manual-card-creation"
                    aria-expanded={composer === 'manual'}
                    onClick={() => setComposer(composer === 'manual' ? null : 'manual')}
                    variant={composer === 'manual' ? 'primary' : 'secondary'}
                  >
                    <Plus className="size-4" /> Manual card
                  </Button>
                  <Button
                    aria-controls="ai-card-generation"
                    aria-expanded={composer === 'ai'}
                    onClick={() => setComposer(composer === 'ai' ? null : 'ai')}
                    variant={composer === 'ai' ? 'primary' : 'secondary'}
                  >
                    <Sparkles className="size-4" /> AI generation
                    {aiDrafts.length
                      ? ` · ${aiDrafts.length} draft${aiDrafts.length === 1 ? '' : 's'}`
                      : ''}
                  </Button>
                </div>
              </CardContent>
            </Card>
            {replaceCard && (
              <ConfirmDialog
                confirmLabel="Discard and open"
                description="Keep editing your unsaved card, or discard its changes to open the selected library card."
                onCancel={() => setReplaceCard(null)}
                onConfirm={() => {
                  openCardEditor(replaceCard)
                  setReplaceCard(null)
                }}
                open
                title="Discard unsaved card edits?"
              />
            )}
            <Card
              className="mb-6"
              hidden={composer !== 'manual'}
              id="manual-card-creation"
            >
              <CardHeader>
                <h2 className="text-lg font-semibold text-clinical-navy">
                  {editingId ? 'Edit flashcard' : 'Create a flashcard'}
                </h2>
                <p className="mt-1 text-sm text-ink-muted">
                  Text is rendered safely as plain readable content. No HTML is
                  accepted.
                </p>
              </CardHeader>
              <CardContent>
                <form className="grid gap-4 md:grid-cols-2" onSubmit={save}>
                  <Textarea
                    id="front-prompt"
                    className="md:col-span-2"
                    label="Front · prompt"
                    disabled={pending}
                    value={form.front}
                    onChange={(event) =>
                      setForm({ ...form, front: event.target.value })
                    }
                    placeholder="What do you want to recall?"
                    required
                    rows={3}
                  />
                  <Textarea
                    className="md:col-span-2"
                    label="Back · answer"
                    disabled={pending}
                    value={form.back}
                    onChange={(event) => setForm({ ...form, back: event.target.value })}
                    placeholder="Write the answer in your own words."
                    required
                    rows={4}
                  />
                  <Select
                    label="Subject (optional)"
                    disabled={pending}
                    value={form.subjectId}
                    onChange={(event) =>
                      setForm({ ...form, subjectId: event.target.value, topicId: '' })
                    }
                  >
                    <option value="">Standalone card</option>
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
                    value={form.topicId}
                    disabled={pending || !form.subjectId}
                    onChange={(event) =>
                      setForm({ ...form, topicId: event.target.value })
                    }
                  >
                    <option value="">No topic</option>
                    {topics.map((topic) => (
                      <option key={topic.id} value={topic.id}>
                        {topic.title}
                      </option>
                    ))}
                  </Select>
                  <Input
                    label="Tags"
                    hint="Separate tags with commas."
                    disabled={pending}
                    value={form.tags}
                    onChange={(event) => setForm({ ...form, tags: event.target.value })}
                    placeholder="anatomy, nerves"
                  />
                  <label className="flex min-h-11 items-center gap-3 self-end text-sm font-medium text-clinical-navy">
                    <input
                      checked={form.flagged}
                      className="size-4 accent-[#4e817d]"
                      disabled={pending}
                      onChange={(event) =>
                        setForm({ ...form, flagged: event.target.checked })
                      }
                      type="checkbox"
                    />{' '}
                    Flag for extra attention
                  </label>
                  <div className="flex gap-2 md:col-span-2">
                    <Button disabled={pending} type="submit">
                      {pending ? 'Saving…' : editingId ? 'Save card' : 'Add card'}
                    </Button>
                    {editingId ? (
                      <Button
                        disabled={pending}
                        onClick={resetForm}
                        type="button"
                        variant="ghost"
                      >
                        Cancel
                      </Button>
                    ) : null}
                  </div>
                </form>
                {formError && (
                  <div className="mt-4">
                    <ErrorMessage>{formError}</ErrorMessage>
                  </div>
                )}
              </CardContent>
            </Card>
            <Card
              className="mb-6 min-w-0 border-muted-teal/30 bg-soft-teal/20"
              hidden={composer !== 'ai'}
              id="ai-card-generation"
            >
              <CardHeader>
                <div className="flex items-start gap-3">
                  <Sparkles className="mt-1 size-5 shrink-0 text-muted-teal" />
                  <div className="min-w-0">
                    <h2 className="text-lg font-semibold text-clinical-navy">
                      Generate topic-specific cards
                    </h2>
                    <p className="mt-1 text-sm text-ink-muted">
                      AI drafts are validated and remain editable until you save them.
                      They are not official exam content.
                    </p>
                  </div>
                </div>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="grid gap-4 md:grid-cols-2">
                  <Input
                    className="md:col-span-2"
                    label="Topic"
                    maxLength={160}
                    disabled={aiPending || aiSaving}
                    value={aiTopic}
                    onChange={(event) => setAiTopic(event.target.value)}
                    placeholder="e.g. brachial plexus"
                  />
                  <Select
                    label="AI subject"
                    value={aiSubjectId}
                    disabled={aiPending || aiSaving}
                    onChange={(event) => {
                      const nextSubjectId = event.target.value
                      setAiSubjectId(nextSubjectId)
                      setAiTopicId((current) => {
                        const selected = workspace.data?.topics.find(
                          (topic) => topic.id === current,
                        )
                        return selected?.subject_id === nextSubjectId ? current : ''
                      })
                    }}
                  >
                    <option value="">Standalone cards</option>
                    {workspace.data.subjects
                      .filter((subject) => !subject.archived)
                      .map((subject) => (
                        <option key={subject.id} value={subject.id}>
                          {subject.name}
                        </option>
                      ))}
                  </Select>
                  <Select
                    label="AI saved topic (optional)"
                    value={aiTopicId}
                    disabled={aiPending || aiSaving}
                    onChange={(event) => {
                      const nextTopicId = event.target.value
                      setAiTopicId(nextTopicId)
                      const selected = workspace.data?.topics.find(
                        (topic) => topic.id === nextTopicId,
                      )
                      if (selected) setAiSubjectId(selected.subject_id)
                    }}
                  >
                    <option value="">Use typed topic only</option>
                    {aiTopics.map((topic) => (
                      <option key={topic.id} value={topic.id}>
                        {topic.title}
                      </option>
                    ))}
                  </Select>
                  <Select
                    label="Card count"
                    value={aiCount}
                    disabled={aiPending || aiSaving}
                    onChange={(event) => setAiCount(event.target.value)}
                  >
                    {[1, 2, 3, 4, 5, 6, 7, 8].map((count) => (
                      <option key={count} value={count}>
                        {count} cards
                      </option>
                    ))}
                  </Select>
                  <Select
                    label="Difficulty"
                    value={aiDifficulty}
                    disabled={aiPending || aiSaving}
                    onChange={(event) =>
                      setAiDifficulty(event.target.value as AiDifficulty)
                    }
                  >
                    <option value="first_year">First-year MBBS</option>
                    <option value="gentle">Gentle introduction</option>
                    <option value="exam_review">Exam review</option>
                  </Select>
                  <div className="flex items-end">
                    {aiPending ? (
                      <Button
                        aria-label="Cancel flashcard generation"
                        key="cancel"
                        onClick={cancelAiGeneration}
                        variant="ghost"
                      >
                        <LoaderCircle className="size-4 animate-spin motion-reduce:animate-none" />{' '}
                        Cancel
                      </Button>
                    ) : (
                      <Button
                        disabled={aiSaving || aiDrafts.length > 0}
                        key="generate"
                        onClick={() => void generateAiCards()}
                      >
                        <Sparkles className="size-4" /> Generate cards
                      </Button>
                    )}
                  </div>
                </div>
                <p className="text-xs leading-relaxed text-ink-muted">
                  This context belongs to the AI result itself. A typed topic works
                  without a saved topic, and changing these controls later will not move
                  existing drafts to a different subject. Each generation may use your
                  AI allowance.
                </p>
                {aiError && <ErrorMessage>{aiError}</ErrorMessage>}
                {aiError &&
                  lastAiRequest?.retryable &&
                  !aiPending &&
                  !aiDrafts.length && (
                    <div className="space-y-2">
                      <Button
                        onClick={() => void generateAiCards(lastAiRequest.context)}
                        variant="secondary"
                      >
                        Retry generation
                      </Button>
                      <p className="text-xs text-ink-muted">
                        This retry sends a new request and may count against your AI
                        allowance.
                      </p>
                    </div>
                  )}
                {aiDrafts.length > 0 && (
                  <div className="space-y-4 rounded-2xl border border-ink/10 bg-white p-4">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div>
                        <h3 className="font-semibold text-clinical-navy">
                          Review AI drafts
                        </h3>
                        <p className="text-xs text-ink-muted">
                          Edit the wording, then uncheck cards you do not want to save.
                        </p>
                      </div>
                      <div className="flex flex-wrap gap-2">
                        <Button
                          disabled={aiSaving || !aiDrafts.some((card) => card.approved)}
                          onClick={() => void saveAiCards()}
                        >
                          {aiSaving ? 'Saving…' : 'Save approved cards'}
                        </Button>
                        <Button
                          disabled={aiSaving}
                          onClick={discardAiDrafts}
                          variant="ghost"
                        >
                          Discard drafts
                        </Button>
                      </div>
                    </div>
                    {aiDraftContext && (
                      <p className="min-w-0 break-words text-xs leading-relaxed text-ink-muted">
                        Generated for <strong>{aiDraftContext.topic}</strong> ·{' '}
                        {aiDraftContext.subjectLabel} · {aiDraftContext.topicLabel} ·{' '}
                        {aiDraftContext.count} cards ·{' '}
                        {aiDraftContext.difficulty.replace('_', ' ')}
                      </p>
                    )}
                    <p className="text-xs text-ink-muted">
                      Review or discard these drafts before generating another set.
                      Attempted saves keep their reviewed wording locked for retry.
                    </p>
                    {aiSaving && aiSaveProgress && (
                      <p
                        aria-live="polite"
                        className="text-sm text-ink-muted"
                        role="status"
                      >
                        Saving cards… {aiSaveProgress.completed} of{' '}
                        {aiSaveProgress.total} saved.
                      </p>
                    )}
                    {aiDrafts.map((card, index) => (
                      <div
                        className={`min-w-0 rounded-xl border p-3 ${card.approved ? 'border-muted-teal/40' : 'border-ink/10 opacity-60'}`}
                        key={card.id}
                      >
                        <label className="flex min-h-11 cursor-pointer items-center gap-3">
                          <input
                            checked={card.approved}
                            className="mt-1 size-4 accent-[#4e817d]"
                            disabled={aiSaving || aiAttemptedIds.includes(card.id)}
                            onChange={() =>
                              setAiDrafts((current) =>
                                current.map((item) =>
                                  item.id === card.id
                                    ? { ...item, approved: !item.approved }
                                    : item,
                                ),
                              )
                            }
                            type="checkbox"
                          />
                          <span className="text-xs font-semibold uppercase tracking-[0.12em] text-muted-teal">
                            Draft {index + 1}
                          </span>
                        </label>
                        <Textarea
                          className="mt-3"
                          disabled={aiSaving || aiAttemptedIds.includes(card.id)}
                          label={`Draft ${index + 1} front`}
                          rows={2}
                          value={card.front}
                          onChange={(event) =>
                            setAiDrafts((current) =>
                              current.map((item) =>
                                item.id === card.id
                                  ? { ...item, front: event.target.value }
                                  : item,
                              ),
                            )
                          }
                        />
                        <Textarea
                          className="mt-3"
                          disabled={aiSaving || aiAttemptedIds.includes(card.id)}
                          label={`Draft ${index + 1} back`}
                          rows={3}
                          value={card.back}
                          onChange={(event) =>
                            setAiDrafts((current) =>
                              current.map((item) =>
                                item.id === card.id
                                  ? { ...item, back: event.target.value }
                                  : item,
                              ),
                            )
                          }
                        />
                      </div>
                    ))}
                  </div>
                )}
                {aiSaveError && (
                  <div className="space-y-3">
                    <ErrorMessage>{aiSaveError}</ErrorMessage>
                    {aiSaveProgress && (
                      <p className="text-sm text-ink-muted">
                        Saved {aiSaveProgress.completed} of {aiSaveProgress.total}{' '}
                        cards. The remaining drafts are unchanged.
                      </p>
                    )}
                    <Button
                      disabled={aiSaving}
                      onClick={() => void saveAiCards()}
                      variant="secondary"
                    >
                      Retry saving approved cards
                    </Button>
                  </div>
                )}
                {aiSaveSuccess && (
                  <p
                    aria-live="polite"
                    className="text-sm font-semibold text-muted-teal"
                    role="status"
                  >
                    {aiSaveSuccess}
                  </p>
                )}
              </CardContent>
            </Card>
          </div>
          <div hidden={sectionTab !== 'all' && sectionTab !== 'library'}>
            <Card>
              <CardHeader>
                <div className="flex flex-wrap items-end justify-between gap-4">
                  <div>
                    <h2 className="text-lg font-semibold text-clinical-navy">
                      Your cards{' '}
                      <span className="text-sm font-normal text-ink-muted">
                        ({filteredCards.length})
                      </span>
                    </h2>
                    <p className="mt-1 text-sm text-ink-muted">
                      Due dates are calculated by the educational scheduler, not by
                      opening a card.
                    </p>
                  </div>
                  <div className="grid w-full gap-3 sm:w-auto sm:grid-cols-3">
                    <label className="relative sm:col-span-1">
                      <span className="sr-only">Search cards</span>
                      <Search className="absolute left-3 top-3 size-4 text-ink/40" />
                      <input
                        className="min-h-11 w-full rounded-xl border border-border bg-white pl-9 pr-3 text-sm outline-none focus:border-muted-teal focus:ring-4 focus:ring-muted-teal/15"
                        value={query}
                        onChange={(event) => setQuery(event.target.value)}
                        placeholder="Search"
                      />
                    </label>
                    <Select
                      label="Review status"
                      value={reviewFilter}
                      onChange={(event) =>
                        setReviewFilter(event.target.value as typeof reviewFilter)
                      }
                    >
                      <option value="all">All status</option>
                      <option value="new">New</option>
                      <option value="due">Due</option>
                      <option value="reviewed">Future</option>
                    </Select>
                    <Select
                      label="Subject"
                      value={subjectFilter}
                      onChange={(event) => setSubjectFilter(event.target.value)}
                    >
                      <option value="all">All subjects</option>
                      {workspace.data.subjects.map((subject) => (
                        <option key={subject.id} value={subject.id}>
                          {subject.name}
                        </option>
                      ))}
                    </Select>
                  </div>
                </div>
              </CardHeader>
              <CardContent>
                {filteredCards.length ? (
                  <div className="space-y-3">
                    {filteredCards.map((card) => (
                      <article
                        className="rounded-2xl border border-ink/10 p-4"
                        key={card.id}
                      >
                        <div className="flex flex-col gap-4 sm:flex-row sm:items-start">
                          <div className="min-w-0 flex-1">
                            <div className="mb-2 flex flex-wrap items-center gap-2">
                              <StatusBadge
                                tone={
                                  cardStatus(card, today) === 'due'
                                    ? 'warning'
                                    : cardStatus(card, today) === 'new'
                                      ? 'navy'
                                      : 'neutral'
                                }
                              >
                                {cardStatus(card, today)}
                              </StatusBadge>
                              {card.flagged && (
                                <span className="inline-flex items-center rounded-full bg-red-50 px-2.5 py-1 text-xs font-semibold text-red-800">
                                  <Flag className="mr-1 size-3" /> flagged
                                </span>
                              )}
                              {card.tags.map((tag) => (
                                <span
                                  className="rounded-full bg-warm-ivory px-2 py-1 text-xs text-ink-muted"
                                  key={tag}
                                >
                                  #{tag}
                                </span>
                              ))}
                            </div>
                            <p className="break-words whitespace-pre-wrap font-medium text-clinical-navy">
                              {card.front}
                            </p>
                            {(() => {
                              const subjectLabel = card.subject_id
                                ? subjectLabels.get(card.subject_id)
                                : undefined
                              const topicLabel = card.topic_id
                                ? topicLabels.get(card.topic_id)
                                : undefined
                              if (!subjectLabel && !topicLabel) return null
                              return (
                                <p className="mt-2 break-words text-xs font-semibold text-muted-teal">
                                  {subjectLabel}
                                  {subjectLabel && topicLabel ? ' · ' : ''}
                                  {topicLabel}
                                </p>
                              )
                            })()}
                            <p className="mt-2 break-words whitespace-pre-wrap text-sm leading-relaxed text-ink">
                              {card.back}
                            </p>
                            <p className="mt-3 text-xs text-ink-muted">
                              Next review: {card.next_review_date} · {card.repetition}{' '}
                              reviews · ease {card.ease_factor.toFixed(2)}
                            </p>
                          </div>
                          <div className="flex shrink-0 gap-1">
                            <Button
                              aria-label={`Flag ${card.front}`}
                              onClick={() => void flag(card)}
                              variant="ghost"
                            >
                              <Flag
                                className={`size-4 ${card.flagged ? 'fill-current text-red-700' : ''}`}
                              />
                            </Button>
                            <Button
                              aria-label={`Edit ${card.front}`}
                              disabled={pending}
                              onClick={() => editCard(card)}
                              variant="ghost"
                            >
                              <Pencil className="size-4" />
                            </Button>
                            <Button
                              aria-label={`Delete ${card.front}`}
                              onClick={() => setDeleteId(card.id)}
                              variant="ghost"
                            >
                              <Trash2 className="size-4" />
                            </Button>
                          </div>
                        </div>
                      </article>
                    ))}
                  </div>
                ) : (
                  <NoRecords
                    action={
                      <Button variant="secondary" onClick={openManualCreation}>
                        <Plus className="size-4" /> Create your first card
                      </Button>
                    }
                    description={
                      cards.length
                        ? 'Try a different search or review filter.'
                        : 'Turn one difficult concept from today into a small prompt and answer.'
                    }
                    title={cards.length ? 'No matching cards' : 'Your library is empty'}
                  />
                )}
              </CardContent>
            </Card>
          </div>
          <ConfirmDialog
            confirmLabel="Delete card"
            description="This removes the card but not any content you wrote elsewhere. Its review history will cascade with the card."
            onCancel={() => setDeleteId(null)}
            onConfirm={() => void remove()}
            open={Boolean(deleteId)}
            pending={pending}
            title="Delete this flashcard?"
          />
        </>
      ) : null}
    </DataState>
  )
}
