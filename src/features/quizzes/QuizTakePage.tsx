import {
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Circle,
  Flag,
  Send,
} from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'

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
  useEffect(() => {
    if (!quizId) return
    let active = true
    queueMicrotask(() => {
      void startQuizAttempt(quizId)
        .then((data) => {
          if (!active) return
          setQuizData(data)
          setAnswers(data.answers)
          answerVersion.current = data.answerVersion
          setIndex(
            data.questions.findIndex(
              (question) => !(data.answers[question.id] ?? []).length,
            ) < 0
              ? 0
              : data.questions.findIndex(
                  (question) => !(data.answers[question.id] ?? []).length,
                ),
          )
          setStatus('ready')
        })
        .catch((cause) => {
          if (!active) return
          setError(safeRevisionError(cause, 'This quiz could not be loaded.'))
          setStatus('error')
        })
    })
    return () => {
      active = false
    }
  }, [quizId])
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
  async function submit() {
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
  }
  return (
    <DataState
      error={error}
      loading={status === 'loading' || workspace.status === 'loading'}
      onRetry={() => window.location.reload()}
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
                      <h2 className="mt-3 text-xl font-semibold leading-relaxed text-clinical-navy">
                        {current.prompt}
                      </h2>
                    </div>
                    <span className="text-sm text-ink/50">
                      {current.marks} mark{current.marks === 1 ? '' : 's'}
                    </span>
                  </div>
                  <fieldset className="mt-8 space-y-3">
                    <legend className="sr-only">Answer options</legend>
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
                  <div className="grid grid-cols-5 gap-2">
                    {questions.map((question, questionIndex) => {
                      const answered = (answers[question.id] ?? []).length > 0
                      return (
                        <button
                          aria-label={`Go to question ${questionIndex + 1}${answered ? ', answered' : ', unanswered'}`}
                          className={`grid size-9 place-items-center rounded-lg border text-sm font-semibold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-muted-teal ${questionIndex === index ? 'border-clinical-navy bg-clinical-navy text-white' : answered ? 'border-muted-teal bg-medical-sage text-clinical-navy' : 'border-ink/10 text-ink/55'}`}
                          key={question.id}
                          onClick={() => setIndex(questionIndex)}
                          type="button"
                        >
                          {answered ? (
                            <CheckCircle2 className="size-4" />
                          ) : (
                            <Circle className="size-4" />
                          )}
                        </button>
                      )
                    })}
                  </div>
                  <p className="mt-5 text-xs leading-relaxed text-ink/55">
                    <Flag className="mr-1 inline size-3" />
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
