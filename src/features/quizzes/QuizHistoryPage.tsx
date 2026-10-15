import { History } from 'lucide-react'
import { useCallback, useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { Card, CardContent } from '../../components/ui/Card'
import { DataState, NoRecords } from '../../components/ui/DataState'
import { PageHeading } from '../../components/ui/PageHeading'
import { StatusBadge } from '../../components/ui/StatusBadge'
import { useStudyWorkspace } from '../../hooks/useStudyWorkspace'
import { listQuizAttempts, safeRevisionError } from '../../lib/data/revision'
import type { QuizAttempt } from '../../types/database'

function formatAttemptDate(
  value: string,
  timezone: string,
  dateFormat: 'long' | 'short' | 'iso',
) {
  if (dateFormat === 'iso') {
    const parts = new Intl.DateTimeFormat('sv-SE', {
      timeZone: timezone,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      hourCycle: 'h23',
    }).formatToParts(new Date(value))
    const part = (type: Intl.DateTimeFormatPartTypes) =>
      parts.find((item) => item.type === type)?.value ?? ''
    return `${part('year')}-${part('month')}-${part('day')} ${part('hour')}:${part('minute')}`
  }
  return new Intl.DateTimeFormat(undefined, {
    timeZone: timezone,
    dateStyle: dateFormat === 'short' ? 'medium' : 'long',
    timeStyle: 'short',
  }).format(new Date(value))
}

export function QuizHistoryPage() {
  const { quizId } = useParams()
  const workspace = useStudyWorkspace()
  const timezone = workspace.data?.preferences.timezone ?? 'UTC'
  const dateFormat = workspace.data?.preferences.date_format ?? 'long'
  const [attempts, setAttempts] = useState<QuizAttempt[]>([])
  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>('loading')
  const [error, setError] = useState('')
  const load = useCallback(async () => {
    if (!quizId) return
    setStatus('loading')
    setError('')
    try {
      setAttempts(await listQuizAttempts(quizId))
      setStatus('ready')
    } catch (cause) {
      setError(safeRevisionError(cause, 'Quiz history could not be loaded.'))
      setStatus('error')
    }
  }, [quizId])
  useEffect(() => {
    queueMicrotask(() => void load())
  }, [load])
  return (
    <DataState
      error={error || workspace.error}
      loaded={status !== 'loading'}
      loading={status === 'loading' || workspace.status === 'loading'}
      onRetry={() => {
        void load()
        void workspace.reload()
      }}
    >
      {status === 'ready' && attempts.length ? (
        <>
          <PageHeading
            compact
            description="Saved attempts retain the question snapshots used for their score."
            eyebrow="Quiz history"
            title="Your previous attempts."
          />
          <div className="space-y-3">
            {attempts.map((attempt, index) => (
              <Card key={attempt.id}>
                <CardContent className="flex flex-wrap items-center gap-4">
                  <History className="size-5 text-muted-teal" />
                  <div className="flex-1">
                    <p className="font-semibold text-clinical-navy">
                      Attempt {index + 1} ·{' '}
                      {attempt.completed_at
                        ? formatAttemptDate(attempt.completed_at, timezone, dateFormat)
                        : `Incomplete · ${attempt.id.slice(0, 8)}`}
                    </p>
                    <p className="mt-1 text-sm text-ink/60">
                      {attempt.score ?? 0}/{attempt.max_score ?? 0} ·{' '}
                      {Math.round((attempt.percentage ?? 0) * 100)}%
                    </p>
                  </div>
                  <StatusBadge
                    tone={
                      attempt.completed_at
                        ? attempt.passed
                          ? 'success'
                          : 'warning'
                        : 'neutral'
                    }
                  >
                    {attempt.completed_at
                      ? attempt.passed
                        ? 'Passed'
                        : 'Below threshold'
                      : 'In progress'}
                  </StatusBadge>
                  <Link
                    aria-label={`${attempt.completed_at ? 'Review' : 'Resume'} attempt ${index + 1}, ${attempt.completed_at ? formatAttemptDate(attempt.completed_at, timezone, dateFormat) : attempt.id.slice(0, 8)}`}
                    className="text-sm font-semibold text-muted-teal underline"
                    to={
                      attempt.completed_at
                        ? `/app/quizzes/${quizId}/results/${attempt.id}`
                        : `/app/quizzes/${quizId}/take?attemptId=${attempt.id}`
                    }
                  >
                    {attempt.completed_at ? 'Review' : 'Resume'}
                  </Link>
                </CardContent>
              </Card>
            ))}
          </div>
        </>
      ) : status === 'ready' ? (
        <NoRecords
          action={
            <Link
              className="inline-flex min-h-11 items-center rounded-xl bg-medical-sage px-4 py-2.5 text-sm font-semibold text-clinical-navy"
              to={`/app/quizzes/${quizId}/take`}
            >
              Take quiz
            </Link>
          }
          description="Completed attempts will appear here and will remain tied to their historical snapshots."
          title="No attempts yet"
        />
      ) : null}
    </DataState>
  )
}
