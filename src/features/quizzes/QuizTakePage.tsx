import {
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Circle,
  Info,
  Send,
} from 'lucide-react'
import { useCallback, useEffect, useRef, useState } from 'react'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom'

import { Button } from '../../components/ui/Button'
import { Card, CardContent, CardHeader } from '../../components/ui/Card'
import { ConfirmDialog } from '../../components/ui/ConfirmDialog'
import { DataState, NoRecords } from '../../components/ui/DataState'
import { ErrorMessage } from '../../components/ui/ErrorMessage'
import { PageHeading } from '../../components/ui/PageHeading'
import { StatusBadge } from '../../components/ui/StatusBadge'
import { useStudyWorkspace } from '../../hooks/useStudyWorkspace'
import {
  saveQuizAnswers,
  startQuizAttempt,
  safeRevisionError,
  submitQuizAttempt,
} from '../../lib/data/revision'
import type { QuizSession, PublicQuizQuestion } from '../../lib/data/revision'

export function QuizTakePage() {
  const { quizId } = useParams()
  const [searchParams] = useSearchParams()
  const navigate = useNavigate()
  const workspace = useStudyWorkspace()
  const [quizData, setQuizData] = useState<QuizSession | null>(null)
  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>('loading')
  const [error, setError] = useState('')
  const [answers, setAnswers] = useState<Record<string, number[]>>({})
  const [index, setIndex] = useState(0)
  const [confirm, setConfirm] = useState(false)
  const [pending, setPending] = useState(false)
  const [submitError, setSubmitError] = useState('')
  const answerVersion = useRef(0)
  const saveChain = useRef(Promise.resolve())
  const questionHeadingRef = useRef<HTMLHeadingElement>(null)
  const [timerDeadline, setTimerDeadline] = useState<number | null>(null)
  const [remainingMs, setRemainingMs] = useState<number | null>(null)
  const timedOut = useRef(false)
  const submitRef = useRef<() => void>(() => {})
  const isTimed = searchParams.get('timed') === '1'
  const requestedMinutes = Number(searchParams.get('minutes') ?? 30)
  const durationMinutes =
    Number.isInteger(requestedMinutes) &&
    requestedMinutes >= 1 &&
    requestedMinutes <= 180
      ? requestedMinutes
      : 30
  const loadAttempt = useCallback(async () => {
    if (!quizId) return
    setStatus('loading')
    setError('')
    try {
      const data = await startQuizAttempt(
        quizId,
        searchParams.get('attemptId') ?? undefined,
      )
      setQuizData(data)
      timedOut.current = false
      if (isTimed) {
        const timerKey = `medora:quiz-deadline:v1:${data.attemptId}`
        let deadline: number
        try {
          const savedDeadline = Number(window.localStorage.getItem(timerKey))
          deadline =
            Number.isFinite(savedDeadline) && savedDeadline > 0
              ? savedDeadline
              : Date.now() + durationMinutes * 60_000
          window.localStorage.setItem(timerKey, String(deadline))
        } catch {
          deadline = Date.now() + durationMinutes * 60_000
        }
        setTimerDeadline(deadline)
        setRemainingMs(Math.max(0, deadline - Date.now()))
      } else {
        setTimerDeadline(null)
        setRemainingMs(null)
      }
      setAnswers(data.answers)
      answerVersion.current = data.answerVersion
      const firstUnanswered = data.questions.findIndex(
        (question) => !(data.answers[question.id] ?? []).length,
      )
      setIndex(firstUnanswered < 0 ? 0 : firstUnanswered)
      setStatus('ready')
    } catch (cause) {
      setError(safeRevisionError(cause, 'This quiz could not be loaded.'))
      setStatus('error')
    }
  }, [quizId, searchParams, isTimed, durationMinutes])
  useEffect(() => {
    queueMicrotask(() => void loadAttempt())
  }, [loadAttempt])
  useEffect(() => {
    if (status !== 'ready') return
    queueMicrotask(() => questionHeadingRef.current?.focus())
  }, [index, status])
  const questions = quizData?.questions ?? []
  const current = questions[index]
  const answeredCount = questions.filter(
    (question) => (answers[question.id] ?? []).length > 0,
  ).length
  function select(question: PublicQuizQuestion, value: number) {
    const nextAnswers = (() => {
      const currentAnswer = answers[question.id] ?? []
      const next =
        question.question_type === 'multiple_select'
          ? currentAnswer.includes(value)
            ? currentAnswer.filter((item) => item !== value)
            : [...currentAnswer, value]
          : [value]
      return { ...answers, [question.id]: next }
    })()
    setAnswers(nextAnswers)
    if (quizData) {
      saveChain.current = saveChain.current
        .then(async () => {
          answerVersion.current = await saveQuizAnswers(
            quizData.attemptId,
            nextAnswers,
            answerVersion.current,
          )
        })
        .catch((cause) =>
          setSubmitError(
            safeRevisionError(
              cause,
              'Your draft answer could not be saved. You can still retry before submission.',
            ),
          ),
        )
    }
    /* The chain serializes rapid touch/keyboard input without accepting stale versions. */
  }
  const submit = useCallback(async () => {
    if (!quizId || !quizData || pending) return
    setPending(true)
    setSubmitError('')
    try {
      await saveChain.current
      await submitQuizAttempt({ attemptId: quizData.attemptId, answers })
      navigate(`/app/quizzes/${quizId}/results/${quizData.attemptId}`, {
        replace: true,
      })
    } catch (cause) {
      setSubmitError(
        safeRevisionError(
          cause,
          'The attempt could not be saved. Your answers are still here; retry safely.',
        ),
      )
    } finally {
      setPending(false)
    }
  }, [quizId, quizData, pending, answers, navigate])
  useEffect(() => {
    submitRef.current = () => {
      if (!timedOut.current) timedOut.current = true
      void submit()
    }
  }, [pending, quizData, answers, quizId, submit])
  useEffect(() => {
    if (!timerDeadline || !isTimed) return
    const update = () => {
      const remaining = Math.max(0, timerDeadline - Date.now())
      setRemainingMs(remaining)
      if (remaining === 0 && !timedOut.current) submitRef.current()
    }
    update()
    const interval = window.setInterval(update, 1000)
    return () => window.clearInterval(interval)
  }, [timerDeadline, isTimed])
  const timerLabel =
    remainingMs === null
      ? ''
      : `${Math.floor(remainingMs / 60_000)
          .toString()
          .padStart(2, '0')}:${Math.floor((remainingMs % 60_000) / 1000)
          .toString()
          .padStart(2, '0')}`

  return (
    <DataState
      error={error || workspace.error}
      loading={status === 'loading' || workspace.status === 'loading'}
      onRetry={() => {
        void loadAttempt()
        void workspace.reload()
      }}
    >
      {status === 'ready' && quizData ? (
        questions.length === 0 ? (
          <NoRecords
            action={
              <Link
                className="inline-flex min-h-11 items-center rounded-xl bg-medical-sage px-4 py-2.5 text-sm font-semibold text-clinical-navy"
                to={`/app/quizzes/${quizId}/edit`}
              >
                Add questions
              </Link>
            }
            description="A quiz cannot be submitted until it has at least one valid authored question."
            title="This quiz has no questions"
          />
        ) : (
          <>
            <PageHeading
              compact
              description={
                quizData.quiz.description ||
                'Unanswered questions are scored as incorrect. Answer keys stay hidden until submission.'
              }
              eyebrow="Quiz practice"
              title={quizData.quiz.title}
            />
            <div className="mb-6 flex flex-wrap items-center gap-3">
              <StatusBadge tone="navy">
                {`Question ${index + 1} of ${questions.length}`}
              </StatusBadge>
              {isTimed && timerLabel && (
                <StatusBadge
                  tone={
                    remainingMs !== null && remainingMs <= 60_000
                      ? 'warning'
                      : 'neutral'
                  }
                >
                  {`Time left ${timerLabel}`}
                </StatusBadge>
              )}
              <StatusBadge
                tone={answeredCount === questions.length ? 'success' : 'neutral'}
              >
                {`${answeredCount}/${questions.length} answered`}
              </StatusBadge>
              <span className="text-sm text-ink/55">
                Pass threshold {Math.round(quizData.quiz.pass_threshold * 100)}%
              </span>
            </div>
            <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_15rem]">
              <Card>
                <CardContent className="p-6 sm:p-10">
                  <div className="flex items-start justify-between gap-4">
                    <div>
                      <p className="text-xs font-semibold uppercase tracking-[0.16em] text-muted-teal">
                        Question {index + 1}
                      </p>
                      <h2
                        className="mt-3 text-xl font-semibold leading-relaxed text-clinical-navy focus:outline-none"
                        ref={questionHeadingRef}
                        tabIndex={-1}
                      >
                        {current.prompt}
                      </h2>
                    </div>
                    <span className="text-sm text-ink/50">
                      {current.marks} mark{current.marks === 1 ? '' : 's'}
                    </span>
                  </div>
                  <fieldset
                    aria-labelledby={`question-${current.id}`}
                    className="mt-8 space-y-3"
                  >
                    <legend className="sr-only" id={`question-${current.id}`}>
                      Answer options for question {index + 1}: {current.prompt}
                    </legend>
                    {current.options.map((option, optionIndex) => {
                      const selected = (answers[current.id] ?? []).includes(optionIndex)
                      return (
                        <label
                          className={`flex cursor-pointer items-start gap-3 rounded-xl border p-4 transition-colors focus-within:ring-4 focus-within:ring-muted-teal/15 ${selected ? 'border-muted-teal bg-soft-teal' : 'border-ink/10 hover:bg-warm-ivory'}`}
                          key={`${current.id}-${optionIndex}`}
                        >
                          <input
                            checked={selected}
                            className="mt-1 size-4 accent-[#4e817d]"
                            name={current.id}
                            onChange={() => select(current, optionIndex)}
                            type={
                              current.question_type === 'multiple_select'
                                ? 'checkbox'
                                : 'radio'
                            }
                          />
                          <span className="text-sm leading-relaxed text-clinical-navy">
                            {option}
                          </span>
                        </label>
                      )
                    })}
                  </fieldset>
                  <div className="mt-8 flex flex-wrap justify-between gap-3">
                    <Button
                      disabled={index === 0}
                      onClick={() => setIndex((value) => value - 1)}
                      variant="ghost"
                    >
                      <ChevronLeft className="size-4" /> Previous
                    </Button>
                    {index < questions.length - 1 ? (
                      <Button onClick={() => setIndex((value) => value + 1)}>
                        Next <ChevronRight className="size-4" />
                      </Button>
                    ) : (
                      <Button onClick={() => setConfirm(true)}>
                        <Send className="size-4" /> Review submission
                      </Button>
                    )}
                  </div>
                  {submitError && (
                    <div className="mt-4">
                      <ErrorMessage>{submitError}</ErrorMessage>
                    </div>
                  )}
                </CardContent>
              </Card>
              <Card>
                <CardHeader>
                  <h2 className="text-sm font-semibold text-clinical-navy">
                    Question navigator
                  </h2>
                </CardHeader>
                <CardContent>
                  <div className="grid grid-cols-4 gap-2 sm:grid-cols-5">
                    {questions.map((question, questionIndex) => {
                      const answered = (answers[question.id] ?? []).length > 0
                      return (
                        <button
                          aria-label={`Go to question ${questionIndex + 1}${answered ? ', answered' : ', unanswered'}`}
                          aria-current={questionIndex === index ? 'step' : undefined}
                          className={`grid min-h-11 min-w-11 place-items-center rounded-lg border text-sm font-semibold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-muted-teal ${questionIndex === index ? 'border-clinical-navy bg-clinical-navy text-white' : answered ? 'border-muted-teal bg-medical-sage text-clinical-navy' : 'border-ink/10 text-ink-muted'}`}
                          key={question.id}
                          onClick={() => setIndex(questionIndex)}
                          type="button"
                        >
                          <span className="sr-only">Question {questionIndex + 1}</span>
                          {answered ? (
                            <CheckCircle2 aria-hidden="true" className="size-4" />
                          ) : (
                            <Circle aria-hidden="true" className="size-4" />
                          )}
                        </button>
                      )
                    })}
                  </div>
                  <p className="mt-5 text-xs leading-relaxed text-ink-muted">
                    <Info aria-hidden="true" className="mr-1 inline size-3" />
                    Skips remain unanswered and are scored incorrect on submission.
                  </p>
                </CardContent>
              </Card>
            </div>
            <ConfirmDialog
              confirmLabel="Submit attempt"
              description={`You have answered ${answeredCount} of ${questions.length} questions. Unanswered questions will be incorrect, and the saved result will not be editable.`}
              onCancel={() => setConfirm(false)}
              onConfirm={() => {
                setConfirm(false)
                void submit()
              }}
              open={confirm}
              pending={pending}
              title="Submit this quiz?"
            />
          </>
        )
      ) : null}
    </DataState>
  )
}
