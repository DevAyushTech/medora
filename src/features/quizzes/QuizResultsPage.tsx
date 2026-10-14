import { CheckCircle2, RotateCcw, XCircle } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'

import { Card, CardContent, CardHeader } from '../../components/ui/Card'
import { DataState } from '../../components/ui/DataState'
import { ErrorMessage } from '../../components/ui/ErrorMessage'
import { PageHeading } from '../../components/ui/PageHeading'
import { StatusBadge } from '../../components/ui/StatusBadge'
import { useStudyWorkspace } from '../../hooks/useStudyWorkspace'
import { loadQuizAttempt, safeRevisionError } from '../../lib/data/revision'
import type { QuizAttempt, QuizResponse } from '../../types/database'

export function QuizResultsPage() {
  const { attemptId, quizId } = useParams()
  const workspace = useStudyWorkspace()
  const [attempt, setAttempt] = useState<QuizAttempt | null>(null)
  const [responses, setResponses] = useState<QuizResponse[]>([])
  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>('loading')
  const [error, setError] = useState('')
  useEffect(() => {
    if (!attemptId || !quizId) return
    let active = true
    queueMicrotask(() => {
      void loadQuizAttempt(attemptId, quizId)
        .then((result) => {
          if (!active) return
          setAttempt(result.attempt)
          setResponses(result.responses)
          setStatus('ready')
        })
        .catch((cause) => {
          if (!active) return
          setError(safeRevisionError(cause, 'Quiz result could not be loaded.'))
          setStatus('error')
        })
    })
    return () => {
      active = false
    }
  }, [attemptId, quizId])
  return (
    <DataState
      error={error}
      loading={status === 'loading' || workspace.status === 'loading'}
      onRetry={() => window.location.reload()}
    >
      {status === 'ready' && attempt ? (
        <>
          <PageHeading
            description="This result is based on the saved question snapshots from this attempt."
            eyebrow="Quiz result"
            title="Review what you learned."
          />
          <Card className="mb-6">
            <CardContent className="flex flex-wrap items-center gap-6 p-6">
              <div>
                <p className="text-sm text-ink/60">Score</p>
                <p className="mt-1 text-4xl font-semibold text-clinical-navy">
                  {attempt.score ?? 0}/{attempt.max_score ?? 0}
                </p>
              </div>
              <div>
                <p className="text-sm text-ink/60">Percentage</p>
                <p className="mt-1 text-4xl font-semibold text-clinical-navy">
                  {Math.round((attempt.percentage ?? 0) * 100)}%
                </p>
              </div>
              <StatusBadge tone={attempt.passed ? 'success' : 'warning'}>
                {attempt.passed ? 'Passed threshold' : 'Below threshold'}
              </StatusBadge>
              <div className="ml-auto flex gap-2">
                <Link
                  className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-clinical-navy px-4 py-2.5 text-sm font-semibold text-white"
                  to={`/app/quizzes/${quizId}/take`}
                >
                  <RotateCcw className="size-4" /> Retake
                </Link>
                <Link
                  className="inline-flex min-h-11 items-center rounded-xl bg-medical-sage px-4 py-2.5 text-sm font-semibold text-clinical-navy"
                  to="/app/quizzes"
                >
                  All quizzes
                </Link>
              </div>
            </CardContent>
          </Card>
          <div className="space-y-4">
            {responses.map((response, index) => (
              <Card key={response.id}>
                <CardHeader className="flex flex-row items-start gap-3">
                  <div
                    className={response.is_correct ? 'text-muted-teal' : 'text-red-700'}
                  >
                    {response.is_correct ? (
                      <CheckCircle2 className="size-5" />
                    ) : (
                      <XCircle className="size-5" />
                    )}
                  </div>
                  <div>
                    <p className="text-sm font-semibold text-clinical-navy">
                      Question {index + 1}
                    </p>
                    <h2 className="mt-1 font-medium leading-relaxed text-clinical-navy">
                      {response.prompt_snapshot}
                    </h2>
                  </div>
                </CardHeader>
                <CardContent>
                  <p className="text-sm text-ink/65">
                    Your answer:{' '}
                    {response.selected_indices.length
                      ? response.selected_indices
                          .map((value) => response.options_snapshot[value])
                          .join(', ')
                      : 'Unanswered'}
                  </p>
                  {!response.is_correct && (
                    <p className="mt-2 text-sm text-ink/65">
                      Correct answer:{' '}
                      {response.correct_indices_snapshot
                        .map((value) => response.options_snapshot[value])
                        .join(', ')}
                    </p>
                  )}
                  {response.explanation_snapshot && (
                    <p className="mt-4 rounded-xl bg-warm-ivory p-4 text-sm leading-relaxed text-ink/65">
                      {response.explanation_snapshot}
                    </p>
                  )}
                </CardContent>
              </Card>
            ))}
          </div>
        </>
      ) : (
        <ErrorMessage>{error || 'This result is unavailable.'}</ErrorMessage>
      )}
    </DataState>
  )
}
