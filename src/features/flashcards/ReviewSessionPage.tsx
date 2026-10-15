import { Check, Eye, RotateCcw, SkipForward } from 'lucide-react'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Link } from 'react-router-dom'

import { Button } from '../../components/ui/Button'
import { Card, CardContent } from '../../components/ui/Card'
import { DataState, NoRecords } from '../../components/ui/DataState'
import { ErrorMessage } from '../../components/ui/ErrorMessage'
import { LoadingState } from '../../components/ui/LoadingState'
import { PageHeading } from '../../components/ui/PageHeading'
import { StatusBadge } from '../../components/ui/StatusBadge'
import { useStudyWorkspace } from '../../hooks/useStudyWorkspace'
import { useNow } from '../../hooks/useNow'
import {
  dueFlashcards,
  newFlashcards,
  recordFlashcardReview,
  safeRevisionError,
} from '../../lib/data/revision'
import { localDateTimeParts } from '../../lib/date'
import type { Flashcard, ReviewRating } from '../../types/database'

const ratings: Array<{
  value: ReviewRating
  label: string
  hint: string
  variant: 'primary' | 'secondary' | 'ghost'
}> = [
  { value: 'again', label: 'Again', hint: 'Reset to 1 day', variant: 'ghost' },
  { value: 'hard', label: 'Hard', hint: 'Small step forward', variant: 'ghost' },
  { value: 'good', label: 'Good', hint: 'Normal recall', variant: 'secondary' },
  { value: 'easy', label: 'Easy', hint: 'Longer interval', variant: 'secondary' },
]

export function ReviewSessionPage() {
  const workspace = useStudyWorkspace()
  const now = useNow()
  const timezone = workspace.data?.preferences.timezone ?? 'UTC'
  const today = localDateTimeParts(now, timezone).date
  const [queue, setQueue] = useState<Flashcard[]>([])
  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>('loading')
  const [error, setError] = useState('')
  const [revealed, setRevealed] = useState(false)
  const [index, setIndex] = useState(0)
  const [completed, setCompleted] = useState(0)
  const [saving, setSaving] = useState(false)
  const [saveError, setSaveError] = useState('')
  const reviewEventKeys = useRef(new Map<string, string>())
  const reviewSessionId = useRef(crypto.randomUUID())

  const load = useCallback(async () => {
    setStatus('loading')
    setError('')
    reviewEventKeys.current = new Map()
    reviewSessionId.current = crypto.randomUUID()
    try {
      const [due, fresh] = await Promise.all([dueFlashcards(today), newFlashcards(20)])
      const seen = new Set<string>()
      setQueue(
        [...due, ...fresh].filter(
          (card) => !seen.has(card.id) && (seen.add(card.id), true),
        ),
      )
      setIndex(0)
      setCompleted(0)
      setRevealed(false)
      setStatus('ready')
    } catch (cause) {
      setStatus('error')
      setError(safeRevisionError(cause, 'Review cards could not be loaded.'))
    }
  }, [today])
  useEffect(() => {
    let active = true
    queueMicrotask(() => {
      if (active) void load()
    })
    return () => {
      active = false
    }
  }, [load])
  const card = queue[index]
  const remaining = Math.max(0, queue.length - index)
  const progress = queue.length ? Math.round((completed / queue.length) * 100) : 0

  async function rate(rating: ReviewRating) {
    if (!card || !revealed || saving) return
    setSaving(true)
    setSaveError('')
    try {
      const eventKey = reviewEventKeys.current.get(card.id) ?? crypto.randomUUID()
      reviewEventKeys.current.set(card.id, eventKey)
      await recordFlashcardReview(
        card,
        rating,
        today,
        timezone,
        reviewSessionId.current,
        eventKey,
      )
      setCompleted((value) => value + 1)
      setIndex((value) => value + 1)
      setRevealed(false)
    } catch (cause) {
      setSaveError(
        safeRevisionError(
          cause,
          'Review could not be saved. The card remains available for a safe retry.',
        ),
      )
    } finally {
      setSaving(false)
    }
  }

  const empty = useMemo(
    () => status === 'ready' && queue.length === 0,
    [queue.length, status],
  )
  const sessionComplete =
    status === 'ready' && index >= queue.length && queue.length > 0
  return (
    <DataState
      error={error || workspace.error}
      loading={status === 'loading' || workspace.status === 'loading'}
      onRetry={() => {
        void load()
        void workspace.reload()
      }}
    >
      {empty ? (
        <NoRecords
          action={
            <Link
              className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-clinical-navy px-4 py-2.5 text-sm font-semibold text-white"
              to="/app/flashcards"
            >
              Open flashcard library
            </Link>
          }
          description="There are no due or new cards in this session. Add a card or return when your next review is due."
          title="Nothing due right now"
        />
      ) : card ? (
        <>
          <PageHeading
            compact
            description={`${remaining} card${remaining === 1 ? '' : 's'} in this session · ${completed} completed`}
            eyebrow="Daily review"
            title="One card at a time."
          />
          <div className="mx-auto max-w-2xl">
            <div className="mb-4 flex items-center justify-between text-sm text-ink/55">
              <span>Progress</span>
              <span>{progress}%</span>
            </div>
            <div className="mb-8 h-2 overflow-hidden rounded-full bg-ink/10">
              <div
                className="h-full rounded-full bg-muted-teal transition-[width] motion-reduce:transition-none"
                style={{ width: `${progress}%` }}
              />
            </div>
            <Card className="overflow-hidden">
              <CardContent className="min-h-[22rem] p-6 sm:p-10">
                <div className="flex items-center justify-between gap-3">
                  <StatusBadge tone="navy">
                    {card.repetition === 0 ? 'New' : `Review ${index + 1}`}
                  </StatusBadge>
                  <span className="text-sm text-ink/50">
                    {index + 1} / {queue.length}
                  </span>
                </div>
                <div className="mt-12 text-center">
                  <p className="whitespace-pre-wrap text-xl leading-relaxed text-clinical-navy sm:text-2xl">
                    {revealed ? card.back : card.front}
                  </p>
                  {revealed && (
                    <p className="mt-8 text-xs uppercase tracking-[0.14em] text-muted-teal">
                      Answer
                    </p>
                  )}
                </div>
              </CardContent>
            </Card>
            {saveError && (
              <div className="mt-4">
                <ErrorMessage>{saveError}</ErrorMessage>
              </div>
            )}
            {!revealed ? (
              <div className="mt-5 flex justify-center">
                <Button onClick={() => setRevealed(true)}>
                  <Eye className="size-4" /> Reveal answer
                </Button>
              </div>
            ) : (
              <div className="mt-5 grid gap-3 sm:grid-cols-4">
                {ratings.map((rating) => (
                  <Button
                    disabled={saving}
                    key={rating.value}
                    onClick={() => void rate(rating.value)}
                    variant={rating.variant}
                  >
                    <span>
                      <span className="block">{rating.label}</span>
                      <span className="block text-[0.68rem] font-normal opacity-75">
                        {rating.hint}
                      </span>
                    </span>
                  </Button>
                ))}
              </div>
            )}
            {!revealed && (
              <div className="mt-4 flex justify-center">
                <Button
                  disabled={saving}
                  onClick={() => {
                    setIndex((value) => value + 1)
                    setRevealed(false)
                  }}
                  variant="ghost"
                >
                  <SkipForward className="size-4" /> Skip for now
                </Button>
              </div>
            )}
          </div>
        </>
      ) : sessionComplete ? (
        <Card>
          <CardContent className="mx-auto max-w-lg space-y-4 p-8 text-center">
            <Check className="mx-auto size-10 text-muted-teal" />
            <h2 className="text-2xl font-semibold text-clinical-navy">
              Review complete
            </h2>
            <p className="text-ink/65">
              {completed > 0
                ? `You completed ${completed} persisted review${completed === 1 ? '' : 's'} in this session.`
                : 'You skipped every card. Return when you are ready to rate them.'}
            </p>
            <div className="flex justify-center gap-3">
              <Button onClick={() => void load()}>
                <RotateCcw className="size-4" /> Check again
              </Button>
              <Link
                className="inline-flex min-h-11 items-center rounded-xl bg-medical-sage px-4 py-2.5 text-sm font-semibold text-clinical-navy"
                to="/app/flashcards"
              >
                Library
              </Link>
            </div>
          </CardContent>
        </Card>
      ) : (
        <LoadingState label="Preparing review…" />
      )}
    </DataState>
  )
}
