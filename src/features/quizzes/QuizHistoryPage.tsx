import { History } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { Card, CardContent } from '../../components/ui/Card'
import { DataState, NoRecords } from '../../components/ui/DataState'
import { PageHeading } from '../../components/ui/PageHeading'
import { StatusBadge } from '../../components/ui/StatusBadge'
import { useStudyWorkspace } from '../../hooks/useStudyWorkspace'
import { listQuizAttempts, safeRevisionError } from '../../lib/data/revision'
import type { QuizAttempt } from '../../types/database'

export function QuizHistoryPage() {
  const { quizId } = useParams()
  const workspace = useStudyWorkspace()
  const [attempts, setAttempts] = useState<QuizAttempt[]>([])
  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>('loading')
  const [error, setError] = useState('')
  useEffect(() => {
    if (!quizId) return
    let active = true
    queueMicrotask(() => {
      void listQuizAttempts(quizId)
        .then((data) => {
          if (!active) return
          setAttempts(data)
          setStatus('ready')
        })
        .catch((cause) => {
          if (!active) return
          setError(safeRevisionError(cause, 'Quiz history could not be loaded.'))
          setStatus('error')
        })
    })
    return () => {
      active = false
    }
  }, [quizId])
  return (
    <DataState
      error={error}
      loading={status === 'loading' || workspace.status === 'loading'}
      onRetry={() => window.location.reload()}
    >
      {attempts.length ? (
        <>
          <PageHeading
            description="Saved attempts retain the question snapshots used for their score."
            eyebrow="Quiz history"
            title="Your previous attempts."
          />
          <div className="space-y-3">
            {attempts.map((attempt) => (
              <Card key={attempt.id}>
                <CardContent className="flex flex-wrap items-center gap-4">
                  <History className="size-5 text-muted-teal" />
                  <div className="flex-1">
                    <p className="font-semibold text-clinical-navy">
                      {attempt.completed_at
                        ? new Date(attempt.completed_at).toLocaleString()
                        : 'Incomplete attempt'}
                    </p>
                    <p className="mt-1 text-sm text-ink/60">
                      {attempt.score ?? 0}/{attempt.max_score ?? 0} ·{' '}
                      {Math.round((attempt.percentage ?? 0) * 100)}%
                    </p>
                  </div>
                  <StatusBadge tone={attempt.passed ? 'success' : 'warning'}>
                    {attempt.passed ? 'Passed' : 'Below threshold'}
                  </StatusBadge>
                  <Link
                    className="text-sm font-semibold text-muted-teal underline"
                    to={`/app/quizzes/${quizId}/results/${attempt.id}`}
                  >
                    Review
                  </Link>
                </CardContent>
              </Card>
            ))}
          </div>
        </>
      ) : (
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
      )}
    </DataState>
  )
}
