import {
  ClipboardCheck,
  Copy,
  Edit3,
  History,
  LoaderCircle,
  Plus,
  Play,
  Sparkles,
  Trash2,
} from 'lucide-react'
import { useCallback, useEffect, useRef, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'

import { Button } from '../../components/ui/Button'
import { Card, CardContent, CardHeader } from '../../components/ui/Card'
import { ConfirmDialog } from '../../components/ui/ConfirmDialog'
import { DataState, NoRecords } from '../../components/ui/DataState'
import { ErrorMessage } from '../../components/ui/ErrorMessage'
import { Input } from '../../components/ui/Input'
import { PageHeading } from '../../components/ui/PageHeading'
import { Select } from '../../components/ui/Select'
import { Textarea } from '../../components/ui/Textarea'
import { useStudyWorkspace } from '../../hooks/useStudyWorkspace'
import {
  createQuestion,
  createQuiz,
  deleteQuiz,
  duplicateQuiz,
  listQuizzes,
  safeRevisionError,
} from '../../lib/data/revision'
import {
  requestTutor,
  TutorRequestError,
  tutorErrorMessage,
} from '../../lib/data/tutor'
import type { Quiz } from '../../types/database'

type AiDifficulty = 'first_year' | 'gentle' | 'exam_review'
type AiQuestionDraft = {
  id: string
  prompt: string
  optionsText: string
  correctIndex: number
  explanation: string
  approved: boolean
  saved: boolean
}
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

export function QuizzesPage() {
  const workspace = useStudyWorkspace()
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const [quizzes, setQuizzes] = useState<Quiz[]>([])
  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>('loading')
  const [hasLoaded, setHasLoaded] = useState(false)
  const [error, setError] = useState('')
  const [title, setTitle] = useState('')
  const [description, setDescription] = useState('')
  const [subjectId, setSubjectId] = useState('')
  const [threshold, setThreshold] = useState('60')
  const [formError, setFormError] = useState('')
  const [sectionTab, setSectionTab] = useState<'all' | 'library' | 'create'>('all')
  const [composer, setComposer] = useState<'manual' | 'ai' | null>(() =>
    searchParams.get('generate') === '1' ? 'ai' : null,
  )
  const [pending, setPending] = useState(false)
  const [deleteId, setDeleteId] = useState<string | null>(null)
  const [aiTitle, setAiTitle] = useState('')
  const [aiDescription, setAiDescription] = useState('')
  const [aiSubjectId, setAiSubjectId] = useState('')
  const [aiTopic, setAiTopic] = useState('')
  const [aiTopicId, setAiTopicId] = useState('')
  const [aiCount, setAiCount] = useState('4')
  const [aiDifficulty, setAiDifficulty] = useState<AiDifficulty>('first_year')
  const [aiPassThreshold, setAiPassThreshold] = useState('60')
  const [aiQuestions, setAiQuestions] = useState<AiQuestionDraft[]>([])
  const [aiDraftContext, setAiDraftContext] = useState<AiGenerationContext | null>(null)
  const [aiPending, setAiPending] = useState(false)
  const [aiSaving, setAiSaving] = useState(false)
  const [aiError, setAiError] = useState('')
  const [aiSaveError, setAiSaveError] = useState('')
  const [aiSaveSuccess, setAiSaveSuccess] = useState('')
  const [aiSaveProgress, setAiSaveProgress] = useState<AiSaveProgress | null>(null)
  const [aiQuizId, setAiQuizId] = useState<string | null>(null)
  const [savedAiQuizId, setSavedAiQuizId] = useState<string | null>(null)
  const [lastAiRequest, setLastAiRequest] = useState<AiGenerationAttempt | null>(null)
  const [aiAttemptedQuestionIds, setAiAttemptedQuestionIds] = useState<string[]>([])
  const aiAbortController = useRef<AbortController | null>(null)
  const aiGenerationInFlight = useRef(false)
  const aiSaveInFlight = useRef(false)
  const mountedRef = useRef(true)
  const appliedQueryContext = useRef<string | null>(null)
  const manualQuizId = useRef<string | null>(null)
  const load = useCallback(async () => {
    setStatus('loading')
    setError('')
    try {
      const result = await listQuizzes()
      if (!mountedRef.current) return
      setQuizzes(result)
      setHasLoaded(true)
      setStatus('ready')
    } catch (cause) {
      if (!mountedRef.current) return
      setError(safeRevisionError(cause, 'Quizzes could not be loaded.'))
      setStatus('error')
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
        (!subject || item.subject_id === subject.id),
    )
    const resolvedSubjectId = topic?.subject_id ?? subject?.id ?? ''
    const resolvedTopicId = topic?.id ?? ''
    let active = true
    queueMicrotask(() => {
      if (!active) return
      setSubjectId(resolvedSubjectId)
      setAiSubjectId(resolvedSubjectId)
      setAiTopicId(resolvedTopicId)
      if (searchParams.get('generate') === '1') setComposer('ai')
      appliedQueryContext.current = queryContextKey
    })
    return () => {
      active = false
    }
  }, [searchParams, workspace.data])
  async function create() {
    setPending(true)
    setFormError('')
    try {
      const quiz = await createQuiz({
        id: (manualQuizId.current ??= crypto.randomUUID()),
        title,
        description,
        subjectId: subjectId || null,
        passThreshold: Number(threshold) / 100,
      })
      manualQuizId.current = null
      navigate(`/app/quizzes/${quiz.id}/edit`)
    } catch (cause) {
      setFormError(safeRevisionError(cause, 'Quiz could not be created.'))
    } finally {
      setPending(false)
    }
  }
  async function remove() {
    if (!deleteId) return
    setPending(true)
    try {
      await deleteQuiz(deleteId)
      setDeleteId(null)
      await load()
    } catch (cause) {
      setFormError(safeRevisionError(cause, 'Quiz could not be deleted.'))
    } finally {
      setPending(false)
    }
  }
  async function duplicate(id: string) {
    setPending(true)
    setFormError('')
    try {
      navigate(`/app/quizzes/${await duplicateQuiz(id)}/edit`)
    } catch (cause) {
      setFormError(safeRevisionError(cause, 'Quiz could not be duplicated.'))
    } finally {
      setPending(false)
    }
  }

  const aiTopics =
    workspace.data?.topics.filter(
      (topic) =>
        !topic.archived &&
        workspace.data?.subjects.some(
          (subject) => subject.id === topic.subject_id && !subject.archived,
        ) &&
        (!aiSubjectId || topic.subject_id === aiSubjectId),
    ) ?? []
  const subjectLabels = new Map(
    (workspace.data?.subjects ?? []).map((subject) => [subject.id, subject.name]),
  )

  function readAiContext(): AiGenerationContext | null {
    const selectedSubject = workspace.data?.subjects.find(
      (subject) => !subject.archived && subject.id === aiSubjectId,
    )
    const selectedTopic = workspace.data?.topics.find(
      (topic) => !topic.archived && topic.id === aiTopicId,
    )
    const topic = aiTopic.trim() || selectedTopic?.title || ''
    const count = Number(aiCount)
    if (!topic) {
      setAiError('Enter a topic or choose a saved topic before generating questions.')
      return null
    }
    if (!Number.isInteger(count) || count < 1 || count > 8) {
      setAiError('Choose between 1 and 8 questions.')
      return null
    }
    const subjectId = selectedTopic?.subject_id ?? selectedSubject?.id ?? null
    return {
      subjectId,
      subjectLabel:
        workspace.data?.subjects.find((subject) => subject.id === subjectId)?.name ??
        'Standalone quiz',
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
    setAiQuestions([])
    setAiDraftContext(null)
    setAiSaveProgress(null)
    setAiSaveError('')
    setAiSaveSuccess('')
    setAiAttemptedQuestionIds([])
    setAiQuizId(null)
    setSavedAiQuizId(null)
  }

  function cancelAiGeneration() {
    aiAbortController.current?.abort()
    aiAbortController.current = null
    aiGenerationInFlight.current = false
    setAiPending(false)
    setAiError('Quiz generation cancelled.')
    setLastAiRequest(null)
  }

  function updateAiQuestion(id: string, update: Partial<AiQuestionDraft>) {
    setAiQuestions((current) =>
      current.map((item) => (item.id === id ? { ...item, ...update } : item)),
    )
  }

  async function generateAiQuiz(requestContext?: AiGenerationContext) {
    if (aiGenerationInFlight.current || aiSaveInFlight.current) return
    if (aiQuestions.length) {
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
    setAiAttemptedQuestionIds([])
    setAiQuizId(null)
    setSavedAiQuizId(null)
    setLastAiRequest({ context, retryable: false })
    const controller = new AbortController()
    aiAbortController.current = controller
    try {
      const result = await requestTutor(
        {
          requestId: crypto.randomUUID(),
          operation: 'practice_questions',
          message: `Create relevant MBBS-level practice questions for the topic: ${context.topic}. Test mechanisms and understanding, not trivia.`,
          context: {
            subjectId: context.subjectId,
            topicId: context.topicId,
            difficulty: context.difficulty,
            format: 'revision',
            questionCount: context.count,
            sourceText: '',
            sourceTitle: context.topic,
            taskIds: [],
            deadline: null,
          },
          history: [],
        },
        controller.signal,
      )
      if (controller.signal.aborted || !mountedRef.current) return
      if (result.operation !== 'practice_questions')
        throw new Error('Unexpected tutor result.')
      setAiQuestions(
        result.questions.map((question) => ({
          id: crypto.randomUUID(),
          prompt: question.prompt,
          optionsText: question.options.join('\n'),
          correctIndex: question.correctIndex,
          explanation: question.explanation,
          approved: true,
          saved: false,
        })),
      )
      setAiDraftContext(context)
      setLastAiRequest({ context, retryable: false })
    } catch (cause) {
      if (!mountedRef.current || aiAbortController.current !== controller) return
      const retryable = !controller.signal.aborted && canRetryGeneration(cause)
      setAiError(
        controller.signal.aborted
          ? 'Quiz generation cancelled.'
          : tutorErrorMessage(cause, 'AI quiz questions could not be generated.'),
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

  async function saveAiQuiz() {
    if (aiSaveInFlight.current || aiSaving || !aiQuestions.length || !aiDraftContext)
      return
    const pendingQuestions = aiQuestions.filter((item) => item.approved && !item.saved)
    if (!pendingQuestions.length) return
    const passThreshold = Number(aiPassThreshold)
    if (!Number.isFinite(passThreshold) || passThreshold < 0 || passThreshold > 100) {
      setAiSaveError('Choose an AI quiz pass threshold between 0 and 100.')
      return
    }
    const invalidQuestion = pendingQuestions.find((item) => {
      const options = item.optionsText
        .split('\n')
        .map((option) => option.trim())
        .filter(Boolean)
      return (
        !item.prompt.trim() ||
        options.length < 2 ||
        options.length > 8 ||
        !Number.isInteger(item.correctIndex) ||
        item.correctIndex < 0 ||
        item.correctIndex >= options.length ||
        !item.explanation.trim()
      )
    })
    if (invalidQuestion) {
      setAiSaveError(
        'Review each approved question: add a prompt, 2–8 options, an answer, and an explanation.',
      )
      return
    }
    const context = aiDraftContext
    aiSaveInFlight.current = true
    setAiAttemptedQuestionIds((current) => [
      ...new Set([...current, ...pendingQuestions.map((item) => item.id)]),
    ])
    setAiSaving(true)
    setAiError('')
    setAiSaveError('')
    setAiSaveSuccess('')
    const stableQuizId = aiQuizId ?? crypto.randomUUID()
    setAiQuizId(stableQuizId)
    const total = aiQuestions.length
    let completed = aiQuestions.filter((item) => item.saved).length
    setAiSaveProgress({ completed, total })
    const quizTitle = aiTitle.trim() || `${context.topic} practice`
    try {
      await createQuiz({
        id: stableQuizId,
        title: quizTitle,
        description:
          aiDescription.trim() || 'AI-generated draft questions for personal revision.',
        subjectId: context.subjectId,
        passThreshold: passThreshold / 100,
      })
      setSavedAiQuizId(stableQuizId)
      for (const item of pendingQuestions) {
        const options = item.optionsText
          .split('\n')
          .map((option) => option.trim())
          .filter(Boolean)
        const position = aiQuestions.findIndex((question) => question.id === item.id)
        await createQuestion(stableQuizId, {
          id: item.id,
          questionType: 'single_choice',
          prompt: item.prompt,
          options,
          correctIndices: [item.correctIndex],
          explanation: item.explanation,
          marks: 1,
          topicId: context.topicId,
          position,
        })
        completed += 1
        if (mountedRef.current) {
          updateAiQuestion(item.id, { saved: true })
          setAiSaveProgress({ completed, total })
        }
      }
      if (!mountedRef.current) return
      const remaining = aiQuestions.filter((item) => !item.approved)
      setAiQuestions(remaining)
      if (!remaining.length) {
        setAiDraftContext(null)
        setAiQuizId(null)
      }
      setAiSaveProgress(null)
      setAiSaveSuccess(
        `Quiz “${quizTitle}” saved with ${completed} ${completed === 1 ? 'question' : 'questions'}.`,
      )
      await load()
    } catch (cause) {
      if (mountedRef.current) {
        setAiSaveError(
          safeRevisionError(
            cause,
            'The AI quiz could not be saved completely. The saved quiz and remaining drafts are still available for a safe retry.',
          ),
        )
      }
    } finally {
      aiSaveInFlight.current = false
      if (mountedRef.current) setAiSaving(false)
    }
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
            description="Nine first-year subject quizzes are ready, with explanations for every answer. Use them for practice, not as a prediction of official examination questions."
            eyebrow="Year 1 · Quiz practice"
            title="Practice with intention."
          />
          <div
            className="mb-4 flex flex-wrap gap-2"
            role="tablist"
            aria-label="Quiz sections"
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
              Quiz library
            </Button>
            <Button
              role="tab"
              aria-selected={sectionTab === 'create'}
              variant={sectionTab === 'create' ? 'primary' : 'secondary'}
              onClick={() => setSectionTab('create')}
            >
              Create quizzes
            </Button>
          </div>
          <div hidden={sectionTab !== 'all' && sectionTab !== 'create'}>
            <Card className="mb-6 border-muted-teal/30 bg-soft-teal/20">
              <CardContent className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                <div className="min-w-0">
                  <h2 className="text-lg font-semibold text-clinical-navy">
                    Add to your quiz library
                  </h2>
                  <p className="mt-1 text-sm text-ink-muted">
                    Your saved practice sets stay visible while you choose how to create
                    the next one.
                  </p>
                </div>
                <div
                  aria-label="Quiz creation modes"
                  className="flex flex-wrap gap-2"
                  role="group"
                >
                  <Button
                    aria-controls="manual-quiz-creation"
                    aria-expanded={composer === 'manual'}
                    onClick={() => setComposer(composer === 'manual' ? null : 'manual')}
                    variant={composer === 'manual' ? 'primary' : 'secondary'}
                  >
                    <Plus className="size-4" /> Manual quiz
                  </Button>
                  <Button
                    aria-controls="ai-quiz-generation"
                    aria-expanded={composer === 'ai'}
                    onClick={() => setComposer(composer === 'ai' ? null : 'ai')}
                    variant={composer === 'ai' ? 'primary' : 'secondary'}
                  >
                    <Sparkles className="size-4" /> AI generation
                    {aiQuestions.length
                      ? ` · ${aiQuestions.length} draft${aiQuestions.length === 1 ? '' : 's'}`
                      : ''}
                  </Button>
                </div>
              </CardContent>
            </Card>
            {composer === 'manual' && (
              <Card className="mb-6" id="manual-quiz-creation">
                <CardHeader>
                  <h2 className="text-lg font-semibold text-clinical-navy">
                    Create a quiz
                  </h2>
                  <p className="mt-1 text-sm text-ink-muted">
                    Author-created questions are the source of truth in this workspace.
                  </p>
                </CardHeader>
                <CardContent>
                  <form
                    className="grid gap-4 md:grid-cols-2"
                    onSubmit={(event) => {
                      event.preventDefault()
                      void create()
                    }}
                  >
                    <Input
                      id="title"
                      className="md:col-span-2"
                      label="Title"
                      disabled={pending}
                      value={title}
                      onChange={(event) => setTitle(event.target.value)}
                      placeholder="e.g. Upper limb review"
                      required
                    />
                    <Textarea
                      className="md:col-span-2"
                      label="Description (optional)"
                      disabled={pending}
                      value={description}
                      onChange={(event) => setDescription(event.target.value)}
                      placeholder="What should this practice set help you revisit?"
                      rows={3}
                    />
                    <Select
                      label="Subject (optional)"
                      disabled={pending}
                      value={subjectId}
                      onChange={(event) => setSubjectId(event.target.value)}
                    >
                      <option value="">No subject</option>
                      {workspace.data.subjects
                        .filter((subject) => !subject.archived)
                        .map((subject) => (
                          <option key={subject.id} value={subject.id}>
                            {subject.name}
                          </option>
                        ))}
                    </Select>
                    <Input
                      label="Pass threshold (%)"
                      type="number"
                      min={0}
                      max={100}
                      disabled={pending}
                      value={threshold}
                      onChange={(event) => setThreshold(event.target.value)}
                    />
                    <Button disabled={pending} className="md:col-span-2" type="submit">
                      <Plus className="size-4" />
                      {pending ? 'Creating…' : 'Create quiz'}
                    </Button>
                  </form>
                  {formError && (
                    <div className="mt-4">
                      <ErrorMessage>{formError}</ErrorMessage>
                    </div>
                  )}
                </CardContent>
              </Card>
            )}
            {composer === 'ai' && (
              <Card className="mb-6 border-muted-teal/30 bg-soft-teal/20">
                <CardHeader>
                  <div className="flex items-start gap-3">
                    <Sparkles className="mt-1 size-5 shrink-0 text-muted-teal" />
                    <div>
                      <h2 className="text-lg font-semibold text-clinical-navy">
                        Generate a quiz with AI
                      </h2>
                      <p className="mt-1 text-sm text-ink-muted">
                        Questions are validated before they can be saved. They are study
                        drafts, not official examination material.
                      </p>
                    </div>
                  </div>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="grid gap-4 md:grid-cols-2">
                    <Input
                      className="md:col-span-2"
                      label="Quiz title (optional)"
                      maxLength={240}
                      disabled={aiPending || aiSaving || Boolean(aiQuizId)}
                      value={aiTitle}
                      onChange={(event) => setAiTitle(event.target.value)}
                      placeholder="e.g. Cardiac cycle practice"
                    />
                    <Textarea
                      className="md:col-span-2"
                      label="Quiz description (optional)"
                      disabled={aiPending || aiSaving || Boolean(aiQuizId)}
                      value={aiDescription}
                      onChange={(event) => setAiDescription(event.target.value)}
                      placeholder="What should this practice set help you revisit?"
                      rows={2}
                    />
                    <Input
                      className="md:col-span-2"
                      label="Topic"
                      maxLength={160}
                      disabled={aiPending || aiSaving}
                      value={aiTopic}
                      onChange={(event) => setAiTopic(event.target.value)}
                      placeholder="e.g. cardiac cycle"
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
                      <option value="">Standalone quiz</option>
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
                      label="Question count"
                      value={aiCount}
                      disabled={aiPending || aiSaving}
                      onChange={(event) => setAiCount(event.target.value)}
                    >
                      {[1, 2, 3, 4, 5, 6, 8].map((count) => (
                        <option key={count} value={count}>
                          {count} questions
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
                    <Input
                      label="Pass threshold (%)"
                      type="number"
                      min={0}
                      max={100}
                      disabled={aiPending || aiSaving || Boolean(aiQuizId)}
                      value={aiPassThreshold}
                      onChange={(event) => setAiPassThreshold(event.target.value)}
                    />
                    <div className="flex items-end">
                      {aiPending ? (
                        <Button
                          aria-label="Cancel quiz generation"
                          onClick={cancelAiGeneration}
                          variant="ghost"
                        >
                          <LoaderCircle className="size-4 animate-spin motion-reduce:animate-none" />{' '}
                          Cancel
                        </Button>
                      ) : (
                        <Button
                          disabled={aiSaving || aiQuestions.length > 0}
                          onClick={() => void generateAiQuiz()}
                        >
                          <Sparkles className="size-4" /> Generate questions
                        </Button>
                      )}
                    </div>
                  </div>
                  <p className="text-xs leading-relaxed text-ink-muted">
                    This subject, topic, difficulty, and count belong to the AI result
                    itself; they do not read from the hidden manual quiz form. A typed
                    topic works without a saved topic. Each generation may use your AI
                    allowance.
                  </p>
                  {aiError && <ErrorMessage>{aiError}</ErrorMessage>}
                  {aiError &&
                    lastAiRequest?.retryable &&
                    !aiPending &&
                    !aiQuestions.length && (
                      <div className="space-y-2">
                        <Button
                          onClick={() => void generateAiQuiz(lastAiRequest.context)}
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
                  {aiQuestions.length > 0 && (
                    <div className="space-y-4 rounded-2xl border border-ink/10 bg-white p-4">
                      <div className="flex flex-wrap items-center justify-between gap-3">
                        <div>
                          <h3 className="font-semibold text-clinical-navy">
                            Review AI drafts
                          </h3>
                          <p className="text-xs text-ink-muted">
                            Edit the wording and answers before saving. Uncheck anything
                            you do not want.
                          </p>
                        </div>
                        <div className="flex flex-wrap gap-2">
                          <Button disabled={aiSaving} onClick={() => void saveAiQuiz()}>
                            {aiSaving ? 'Saving…' : 'Save approved questions'}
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
                          {aiDraftContext.count} questions ·{' '}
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
                          Saving quiz… {aiSaveProgress.completed} of{' '}
                          {aiSaveProgress.total} questions saved.
                        </p>
                      )}
                      {aiQuestions.map((question, index) => (
                        <article
                          className={`min-w-0 rounded-xl border p-3 ${question.saved ? 'border-muted-teal/40 bg-soft-teal/10' : 'border-ink/10'}`}
                          key={question.id}
                        >
                          <div className="flex items-start gap-3">
                            <input
                              aria-label={`Approve question ${index + 1}`}
                              checked={question.approved}
                              className="mt-1 size-4 shrink-0 accent-[#4e817d]"
                              disabled={
                                aiSaving ||
                                question.saved ||
                                aiAttemptedQuestionIds.includes(question.id)
                              }
                              onChange={() =>
                                updateAiQuestion(question.id, {
                                  approved: !question.approved,
                                })
                              }
                              type="checkbox"
                            />
                            <p className="min-w-0 flex-1 text-xs font-semibold uppercase tracking-[0.12em] text-muted-teal">
                              Question {index + 1}
                              {question.saved ? ' · saved' : ''}
                            </p>
                          </div>
                          <Textarea
                            className="mt-3"
                            disabled={
                              aiSaving ||
                              question.saved ||
                              aiAttemptedQuestionIds.includes(question.id)
                            }
                            label={`Question ${index + 1} prompt`}
                            rows={3}
                            value={question.prompt}
                            onChange={(event) =>
                              updateAiQuestion(question.id, {
                                prompt: event.target.value,
                              })
                            }
                          />
                          <Textarea
                            className="mt-3"
                            disabled={
                              aiSaving ||
                              question.saved ||
                              aiAttemptedQuestionIds.includes(question.id)
                            }
                            hint="One option per line. The answer number starts at 1."
                            label={`Question ${index + 1} options`}
                            rows={4}
                            value={question.optionsText}
                            onChange={(event) =>
                              updateAiQuestion(question.id, {
                                optionsText: event.target.value,
                              })
                            }
                          />
                          <div className="mt-3 grid gap-3 sm:grid-cols-2">
                            <Input
                              disabled={
                                aiSaving ||
                                question.saved ||
                                aiAttemptedQuestionIds.includes(question.id)
                              }
                              label={`Question ${index + 1} correct option number`}
                              min={1}
                              type="number"
                              value={String(question.correctIndex + 1)}
                              onChange={(event) =>
                                updateAiQuestion(question.id, {
                                  correctIndex: Number(event.target.value) - 1,
                                })
                              }
                            />
                            <Textarea
                              disabled={
                                aiSaving ||
                                question.saved ||
                                aiAttemptedQuestionIds.includes(question.id)
                              }
                              label={`Question ${index + 1} explanation`}
                              rows={3}
                              value={question.explanation}
                              onChange={(event) =>
                                updateAiQuestion(question.id, {
                                  explanation: event.target.value,
                                })
                              }
                            />
                          </div>
                        </article>
                      ))}
                    </div>
                  )}
                  {aiSaveError && (
                    <div className="space-y-3">
                      <ErrorMessage>{aiSaveError}</ErrorMessage>
                      {aiSaveProgress && (
                        <p className="text-sm text-ink-muted">
                          Saved {aiSaveProgress.completed} of {aiSaveProgress.total}{' '}
                          questions. The remaining drafts are unchanged.
                        </p>
                      )}
                      <Button
                        disabled={aiSaving}
                        onClick={() => void saveAiQuiz()}
                        variant="secondary"
                      >
                        Retry saving approved questions
                      </Button>
                    </div>
                  )}
                  {aiSaveSuccess && (
                    <div className="flex flex-wrap items-center gap-3" role="status">
                      <p
                        aria-live="polite"
                        className="text-sm font-semibold text-muted-teal"
                      >
                        {aiSaveSuccess}
                      </p>
                      {savedAiQuizId && (
                        <Link
                          className="inline-flex min-h-11 items-center rounded-xl bg-medical-sage px-4 py-2.5 text-sm font-semibold text-clinical-navy"
                          to={`/app/quizzes/${savedAiQuizId}/edit`}
                        >
                          Open quiz editor
                        </Link>
                      )}
                    </div>
                  )}
                </CardContent>
              </Card>
            )}
          </div>
          <div hidden={sectionTab !== 'all' && sectionTab !== 'library'}>
            {quizzes.length ? (
              <div className="grid gap-4 lg:grid-cols-2">
                {quizzes.map((quiz) => (
                  <Card key={quiz.id}>
                    <CardContent>
                      <div className="flex items-start gap-4">
                        <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-medical-sage text-clinical-navy">
                          <ClipboardCheck className="size-5" />
                        </span>
                        <div className="min-w-0 flex-1">
                          <h2 className="break-words font-semibold text-clinical-navy">
                            {quiz.title}
                          </h2>
                          <p className="mt-1 break-words text-sm text-ink-muted">
                            {quiz.description || 'Author-created practice quiz.'}
                          </p>
                          <p className="mt-3 text-xs text-ink-muted">
                            {quiz.subject_id && subjectLabels.get(quiz.subject_id)
                              ? `${subjectLabels.get(quiz.subject_id)} · `
                              : ''}
                            Pass threshold: {Math.round(quiz.pass_threshold * 100)}%
                          </p>
                        </div>
                      </div>
                      <div className="mt-5 flex flex-wrap gap-2">
                        <Link
                          className="inline-flex min-h-10 items-center gap-2 rounded-xl bg-clinical-navy px-3 py-2 text-sm font-semibold text-white"
                          to={`/app/quizzes/${quiz.id}/take`}
                        >
                          <Play className="size-4" /> Take quiz
                        </Link>
                        <Link
                          className="inline-flex min-h-10 items-center gap-2 rounded-xl border border-clinical-navy/20 px-3 py-2 text-sm font-semibold text-clinical-navy"
                          to={`/app/quizzes/${quiz.id}/take?timed=1&minutes=30`}
                        >
                          Timed ? 30 min
                        </Link>
                        <Button
                          aria-label={`Duplicate ${quiz.title}`}
                          disabled={pending}
                          onClick={() => void duplicate(quiz.id)}
                          variant="ghost"
                        >
                          <Copy className="size-4" />
                        </Button>
                        <Link
                          className="inline-flex min-h-10 items-center gap-2 rounded-xl bg-medical-sage px-3 py-2 text-sm font-semibold text-clinical-navy"
                          to={`/app/quizzes/${quiz.id}/edit`}
                        >
                          <Edit3 className="size-4" /> Edit
                        </Link>
                        <Link
                          className="inline-flex min-h-10 items-center gap-2 rounded-xl px-3 py-2 text-sm font-semibold text-clinical-navy hover:bg-medical-sage"
                          to={`/app/quizzes/${quiz.id}/history`}
                        >
                          <History className="size-4" /> History
                        </Link>
                        <Button
                          aria-label={`Delete ${quiz.title}`}
                          onClick={() => setDeleteId(quiz.id)}
                          variant="ghost"
                        >
                          <Trash2 className="size-4" />
                        </Button>
                      </div>
                    </CardContent>
                  </Card>
                ))}
              </div>
            ) : (
              <NoRecords
                action={
                  <Button
                    variant="secondary"
                    onClick={() => {
                      setComposer('manual')
                      queueMicrotask(() => document.getElementById('title')?.focus())
                    }}
                  >
                    <Plus className="size-4" /> Create your first quiz
                  </Button>
                }
                description="A blank quiz is not useful until you add questions. Start with one topic you want to test yourself on."
                title="No quizzes yet"
              />
            )}
          </div>
          <ConfirmDialog
            confirmLabel="Delete quiz"
            description="Deleting a quiz also removes its questions and attempts through the database relationships."
            onCancel={() => setDeleteId(null)}
            onConfirm={() => void remove()}
            open={Boolean(deleteId)}
            pending={pending}
            title="Delete this quiz?"
          />
        </>
      ) : null}
    </DataState>
  )
}
