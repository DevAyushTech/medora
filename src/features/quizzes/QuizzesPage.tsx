import { ClipboardCheck, Copy, Edit3, History, Plus, Play, Trash2 } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'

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
  createQuiz,
  deleteQuiz,
  duplicateQuiz,
  listQuizzes,
  safeRevisionError,
} from '../../lib/data/revision'
import type { Quiz } from '../../types/database'

export function QuizzesPage() {
  const workspace = useStudyWorkspace()
  const navigate = useNavigate()
  const [quizzes, setQuizzes] = useState<Quiz[]>([])
  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>('loading')
  const [error, setError] = useState('')
  const [title, setTitle] = useState('')
  const [description, setDescription] = useState('')
  const [subjectId, setSubjectId] = useState('')
  const [threshold, setThreshold] = useState('60')
  const [formError, setFormError] = useState('')
  const [pending, setPending] = useState(false)
  const [deleteId, setDeleteId] = useState<string | null>(null)
  async function load() {
    setStatus('loading')
    try {
      setQuizzes(await listQuizzes())
      setStatus('ready')
    } catch (cause) {
      setError(safeRevisionError(cause, 'Quizzes could not be loaded.'))
      setStatus('error')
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
  async function create() {
    setPending(true)
    setFormError('')
    try {
      const quiz = await createQuiz({
        title,
        description,
        subjectId: subjectId || null,
        passThreshold: Number(threshold) / 100,
      })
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
  return (
    <DataState
      error={error}
      loading={status === 'loading' || workspace.status === 'loading'}
      onRetry={() => void load()}
    >
      {status === 'ready' && workspace.data ? (
        <>
          <PageHeading
            description="Write your own practice questions and use them as a quiet rehearsal—not a claim about official examinations."
            eyebrow="Quiz practice"
            title="Practice with intention."
          />
          <Card className="mb-6">
            <CardHeader>
              <h2 className="text-lg font-semibold text-clinical-navy">
                Create a quiz
              </h2>
              <p className="mt-1 text-sm text-ink/60">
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
                  value={title}
                  onChange={(event) => setTitle(event.target.value)}
                  placeholder="e.g. Upper limb review"
                  required
                />
                <Textarea
                  className="md:col-span-2"
                  label="Description (optional)"
                  value={description}
                  onChange={(event) => setDescription(event.target.value)}
                  placeholder="What should this practice set help you revisit?"
                  rows={3}
                />
                <Select
                  label="Subject (optional)"
                  value={subjectId}
                  onChange={(event) => setSubjectId(event.target.value)}
                >
                  <option value="">No subject</option>
                  {workspace.data.subjects.map((subject) => (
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
                        <h2 className="truncate font-semibold text-clinical-navy">
                          {quiz.title}
                        </h2>
                        <p className="mt-1 line-clamp-2 text-sm text-ink/60">
                          {quiz.description || 'Author-created practice quiz.'}
                        </p>
                        <p className="mt-3 text-xs text-ink/50">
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
                  onClick={() => document.getElementById('title')?.focus()}
                >
                  <Plus className="size-4" /> Create your first quiz
                </Button>
              }
              description="A blank quiz is not useful until you add questions. Start with one topic you want to test yourself on."
              title="No quizzes yet"
            />
          )}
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
