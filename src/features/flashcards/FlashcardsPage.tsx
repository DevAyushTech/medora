import { BookOpen, Flag, Pencil, Plus, Search, Shuffle, Trash2 } from 'lucide-react'
import { useEffect, useMemo, useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'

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
import { cardStatus } from './format'
import {
  createFlashcard,
  deleteFlashcard,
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
  const now = useNow()
  const [cards, setCards] = useState<Flashcard[]>([])
  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>('loading')
  const [error, setError] = useState('')
  const [form, setForm] = useState(blankForm)
  const [editingId, setEditingId] = useState<string | null>(null)
  const [formError, setFormError] = useState('')
  const [query, setQuery] = useState('')
  const [reviewFilter, setReviewFilter] = useState<'all' | 'new' | 'due' | 'reviewed'>(
    'all',
  )
  const [subjectFilter, setSubjectFilter] = useState('all')
  const [pending, setPending] = useState(false)
  const [deleteId, setDeleteId] = useState<string | null>(null)
  const timezone = workspace.data?.preferences.timezone ?? 'UTC'
  const today = localDateTimeParts(now, timezone).date

  async function load() {
    setStatus('loading')
    setError('')
    try {
      setCards(await listFlashcards())
      setStatus('ready')
    } catch (cause) {
      setStatus('error')
      setError(safeRevisionError(cause, 'Flashcards could not be loaded.'))
    }
  }
  useEffect(() => {
    let active = true
    queueMicrotask(() => {
      if (active) void load()
    })
    return () => {
      active = false
    }
  }, [])

  const topics =
    workspace.data?.topics.filter(
      (topic) =>
        !topic.archived && (!form.subjectId || topic.subject_id === form.subjectId),
    ) ?? []
  const filteredCards = useMemo(
    () =>
      cards.filter((card) => {
        const text = `${card.front} ${card.back} ${card.tags.join(' ')}`.toLowerCase()
        const matchesQuery = !query.trim() || text.includes(query.trim().toLowerCase())
        const matchesReview =
          reviewFilter === 'all' || cardStatus(card, today) === reviewFilter
        const matchesSubject =
          subjectFilter === 'all' || card.subject_id === subjectFilter
        return matchesQuery && matchesReview && matchesSubject
      }),
    [cards, query, reviewFilter, subjectFilter, today],
  )

  function editCard(card: Flashcard) {
    setEditingId(card.id)
    setForm({
      front: card.front,
      back: card.back,
      subjectId: card.subject_id ?? '',
      topicId: card.topic_id ?? '',
      tags: card.tags.join(', '),
      flagged: card.flagged,
    })
    setFormError('')
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }
  function resetForm() {
    setEditingId(null)
    setForm(blankForm)
    setFormError('')
  }
  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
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
      else await createFlashcard(input)
      resetForm()
      await load()
    } catch (cause) {
      setFormError(safeRevisionError(cause, 'Flashcard could not be saved.'))
    } finally {
      setPending(false)
    }
  }
  async function remove() {
    if (!deleteId) return
    setPending(true)
    try {
      await deleteFlashcard(deleteId)
      setDeleteId(null)
      await load()
    } catch (cause) {
      setFormError(safeRevisionError(cause, 'Flashcard could not be deleted.'))
    } finally {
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

  return (
    <DataState
      error={error}
      loading={status === 'loading' || workspace.status === 'loading'}
      onRetry={() => void load()}
    >
      {status === 'ready' && workspace.data ? (
        <>
          <PageHeading
            description="Make recall easier by turning your own course material into small, reviewable prompts."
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
                const shuffled = [...filteredCards].sort(() => Math.random() - 0.5)
                setCards(shuffled)
              }}
            >
              <Shuffle className="size-4" /> Shuffle library
            </Button>
          </div>
          <Card className="mb-6">
            <CardHeader>
              <h2 className="text-lg font-semibold text-clinical-navy">
                {editingId ? 'Edit flashcard' : 'Create a flashcard'}
              </h2>
              <p className="mt-1 text-sm text-ink/60">
                Text is rendered safely as plain readable content. No HTML is accepted.
              </p>
            </CardHeader>
            <CardContent>
              <form className="grid gap-4 md:grid-cols-2" onSubmit={save}>
                <Textarea
                  id="front-prompt"
                  className="md:col-span-2"
                  label="Front · prompt"
                  value={form.front}
                  onChange={(event) => setForm({ ...form, front: event.target.value })}
                  placeholder="What do you want to recall?"
                  required
                  rows={3}
                />
                <Textarea
                  className="md:col-span-2"
                  label="Back · answer"
                  value={form.back}
                  onChange={(event) => setForm({ ...form, back: event.target.value })}
                  placeholder="Write the answer in your own words."
                  required
                  rows={4}
                />
                <Select
                  label="Subject (optional)"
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
                  disabled={!form.subjectId}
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
                  value={form.tags}
                  onChange={(event) => setForm({ ...form, tags: event.target.value })}
                  placeholder="anatomy, nerves"
                />
                <label className="flex min-h-11 items-center gap-3 self-end text-sm font-medium text-clinical-navy">
                  <input
                    checked={form.flagged}
                    className="size-4 accent-[#4e817d]"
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
          <Card>
            <CardHeader>
              <div className="flex flex-wrap items-end justify-between gap-4">
                <div>
                  <h2 className="text-lg font-semibold text-clinical-navy">
                    Your cards{' '}
                    <span className="text-sm font-normal text-ink/50">
                      ({filteredCards.length})
                    </span>
                  </h2>
                  <p className="mt-1 text-sm text-ink/60">
                    Due dates are calculated by the educational scheduler, not by
                    opening a card.
                  </p>
                </div>
                <div className="grid w-full gap-3 sm:w-auto sm:grid-cols-3">
                  <label className="relative sm:col-span-1">
                    <span className="sr-only">Search cards</span>
                    <Search className="absolute left-3 top-3 size-4 text-ink/40" />
                    <input
                      className="min-h-10 w-full rounded-xl border border-ink/15 bg-white pl-9 pr-3 text-sm outline-none focus:border-muted-teal focus:ring-4 focus:ring-muted-teal/15"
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
                      <div className="flex items-start gap-4">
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
                                className="rounded-full bg-warm-ivory px-2 py-1 text-xs text-ink/55"
                                key={tag}
                              >
                                #{tag}
                              </span>
                            ))}
                          </div>
                          <p className="whitespace-pre-wrap font-medium text-clinical-navy">
                            {card.front}
                          </p>
                          <p className="mt-2 whitespace-pre-wrap text-sm leading-relaxed text-ink/65">
                            {card.back}
                          </p>
                          <p className="mt-3 text-xs text-ink/50">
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
                    <Button
                      variant="secondary"
                      onClick={() => document.getElementById('front-prompt')?.focus()}
                    >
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
