import {
  Archive,
  ArrowDown,
  ArrowUp,
  BookOpen,
  Check,
  Edit3,
  Plus,
  RotateCcw,
  Trash2,
} from 'lucide-react'
import { useState } from 'react'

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
import { studyErrorMessage } from '../../lib/errors'
import {
  archiveSubject,
  createSubject,
  createTopic,
  deleteSubject,
  deleteTopic,
  reorderTopics,
  updateSubject,
  updateTopic,
  workspaceOptions,
} from '../../lib/data/study'
import type { SubjectColor, TopicStatus } from '../../types/database'

const suggestedSubjects = [
  'Anatomy',
  'Histology and Cytology',
  'Biochemistry',
  'Biology',
  'Physiology',
  'Medical terminology',
]
const blankSubject = { name: '', description: '', color: 'sage' as SubjectColor }

export function CurriculumPage() {
  const workspace = useStudyWorkspace()
  const data = workspace.data
  const [selectedSubjectId, setSelectedSubjectId] = useState('')
  const [editingSubjectId, setEditingSubjectId] = useState<string | null>(null)
  const [subjectForm, setSubjectForm] = useState(blankSubject)
  const [subjectError, setSubjectError] = useState('')
  const [topicForm, setTopicForm] = useState({
    title: '',
    status: 'not_started' as TopicStatus,
  })
  const [editingTopicId, setEditingTopicId] = useState<string | null>(null)
  const [topicError, setTopicError] = useState('')
  const [pending, setPending] = useState(false)
  const [confirm, setConfirm] = useState<{
    action: 'archive' | 'delete-subject' | 'delete-topic'
    id: string
  } | null>(null)
  const [confirmError, setConfirmError] = useState('')

  const activeSubjects = data?.subjects.filter((subject) => !subject.archived) ?? []
  const archivedSubjects = data?.subjects.filter((subject) => subject.archived) ?? []
  const selectedSubject =
    activeSubjects.find((subject) => subject.id === selectedSubjectId) ??
    activeSubjects[0]
  const selectedTopics =
    data?.topics
      .filter((topic) => topic.subject_id === selectedSubject?.id && !topic.archived)
      .sort((a, b) => a.position - b.position || a.title.localeCompare(b.title)) ?? []

  function beginSubjectEdit(subject: (typeof activeSubjects)[number]) {
    setEditingSubjectId(subject.id)
    setSubjectForm({
      name: subject.name,
      description: subject.description,
      color: subject.color,
    })
    setSubjectError('')
  }

  function resetSubjectForm() {
    setEditingSubjectId(null)
    setSubjectForm(blankSubject)
    setSubjectError('')
  }

  async function submitSubject(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setPending(true)
    setSubjectError('')
    try {
      const value = {
        ...subjectForm,
        position: editingSubjectId
          ? (data?.subjects.find((subject) => subject.id === editingSubjectId)
              ?.position ?? 0)
          : activeSubjects.length,
      }
      const result = editingSubjectId
        ? await updateSubject(editingSubjectId, value)
        : await createSubject(value)
      setSelectedSubjectId(result.id)
      resetSubjectForm()
      await workspace.reload()
    } catch (error) {
      setSubjectError(studyErrorMessage(error, 'Subject could not be saved.'))
    } finally {
      setPending(false)
    }
  }

  async function submitTopic(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!selectedSubject) return
    setPending(true)
    setTopicError('')
    try {
      const value = {
        subjectId: selectedSubject.id,
        title: topicForm.title,
        status: topicForm.status,
        position: editingTopicId
          ? (selectedTopics.find((topic) => topic.id === editingTopicId)?.position ?? 0)
          : selectedTopics.length,
      }
      if (editingTopicId) await updateTopic(editingTopicId, value)
      else await createTopic(value)
      setTopicForm({ title: '', status: 'not_started' })
      setEditingTopicId(null)
      await workspace.reload()
    } catch (error) {
      setTopicError(studyErrorMessage(error, 'Topic could not be saved.'))
    } finally {
      setPending(false)
    }
  }

  async function confirmAction() {
    if (!confirm) return
    setPending(true)
    setConfirmError('')
    try {
      if (confirm.action === 'archive') await archiveSubject(confirm.id, true)
      if (confirm.action === 'delete-subject') await deleteSubject(confirm.id)
      if (confirm.action === 'delete-topic') await deleteTopic(confirm.id)
      if (confirm.id === selectedSubjectId) setSelectedSubjectId('')
      setConfirm(null)
      resetSubjectForm()
      setEditingTopicId(null)
      setTopicForm({ title: '', status: 'not_started' })
      await workspace.reload()
    } catch (error) {
      setConfirmError(
        studyErrorMessage(error, 'The requested change could not be completed.'),
      )
    } finally {
      setPending(false)
    }
  }

  async function moveTopic(topicId: string, direction: -1 | 1) {
    const index = selectedTopics.findIndex((topic) => topic.id === topicId)
    const target = index + direction
    if (index < 0 || target < 0 || target >= selectedTopics.length) return
    const reordered = [...selectedTopics]
    const [moved] = reordered.splice(index, 1)
    reordered.splice(target, 0, moved)
    setTopicError('')
    try {
      await reorderTopics(
        selectedSubject?.id ?? '',
        reordered.map((topic) => topic.id),
      )
      await workspace.reload()
    } catch (error) {
      setTopicError(studyErrorMessage(error, 'Topic order could not be saved.'))
    }
  }

  async function restoreSubject(id: string) {
    setPending(true)
    setSubjectError('')
    try {
      await archiveSubject(id, false)
      await workspace.reload()
    } catch (error) {
      setSubjectError(studyErrorMessage(error, 'Subject could not be restored.'))
    } finally {
      setPending(false)
    }
  }

  return (
    <DataState
      error={workspace.error}
      loading={workspace.status === 'loading'}
      onRetry={() => void workspace.reload()}
    >
      {data ? (
        <>
          <PageHeading
            description="Shape a curriculum around your actual timetable, university, and confidence—not a presumed syllabus."
            eyebrow="Curriculum workspace"
            title="Build your own map."
          />
          <div className="grid gap-6 xl:grid-cols-[minmax(17rem,0.8fr)_minmax(0,1.6fr)]">
            <Card>
              <CardHeader className="flex items-start justify-between gap-3">
                <div>
                  <h2 className="text-lg font-semibold text-clinical-navy">Subjects</h2>
                  <p className="mt-1 text-sm text-ink/60">
                    Only add what belongs to your course.
                  </p>
                </div>
                <BookOpen className="size-5 text-muted-teal" />
              </CardHeader>
              <CardContent className="space-y-2">
                {activeSubjects.map((subject) => (
                  <button
                    className={`flex w-full items-center gap-3 rounded-xl border p-3 text-left transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-muted-teal motion-reduce:transition-none ${selectedSubject?.id === subject.id ? 'border-muted-teal bg-soft-teal' : 'border-ink/10 hover:bg-warm-ivory'}`}
                    key={subject.id}
                    onClick={() => setSelectedSubjectId(subject.id)}
                    type="button"
                  >
                    <span
                      className={`size-3 shrink-0 rounded-full ${workspaceOptions.subjectColors.find((color) => color.value === subject.color)?.className ?? 'bg-medical-sage'}`}
                    />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate font-medium text-clinical-navy">
                        {subject.name}
                      </span>
                      <span className="block truncate text-xs text-ink/55">
                        {
                          data.topics.filter(
                            (topic) =>
                              topic.subject_id === subject.id && !topic.archived,
                          ).length
                        }{' '}
                        topics
                      </span>
                    </span>
                    {selectedSubject?.id === subject.id ? (
                      <Check aria-hidden="true" className="size-4 text-muted-teal" />
                    ) : null}
                  </button>
                ))}
                {!activeSubjects.length ? (
                  <p className="rounded-xl bg-warm-ivory px-3 py-4 text-sm text-ink/60">
                    No subjects yet. Add one below or select a suggestion.
                  </p>
                ) : null}
                {archivedSubjects.length ? (
                  <details className="border-t border-ink/10 pt-4">
                    <summary className="cursor-pointer text-sm font-semibold text-clinical-navy">
                      Archived subjects ({archivedSubjects.length})
                    </summary>
                    <div className="mt-3 space-y-2">
                      {archivedSubjects.map((subject) => (
                        <div
                          className="flex items-center gap-2 rounded-xl bg-warm-ivory px-3 py-2"
                          key={subject.id}
                        >
                          <span className="min-w-0 flex-1 truncate text-sm text-ink/65">
                            {subject.name}
                          </span>
                          <Button
                            disabled={pending}
                            onClick={() => void restoreSubject(subject.id)}
                            variant="ghost"
                          >
                            <RotateCcw className="size-4" /> Restore
                          </Button>
                        </div>
                      ))}
                    </div>
                  </details>
                ) : null}
                <div className="border-t border-ink/10 pt-4">
                  <p className="mb-3 text-xs font-semibold uppercase tracking-[0.14em] text-ink/45">
                    Optional starting points
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {suggestedSubjects.map((name) => (
                      <button
                        className="rounded-full border border-ink/10 px-3 py-1.5 text-xs text-ink/65 hover:border-muted-teal hover:text-clinical-navy focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-muted-teal"
                        key={name}
                        onClick={() => {
                          setSubjectForm({ ...blankSubject, name })
                          setEditingSubjectId(null)
                        }}
                        type="button"
                      >
                        + {name}
                      </button>
                    ))}
                  </div>
                </div>
              </CardContent>
            </Card>

            <div className="space-y-6">
              <Card>
                <CardHeader>
                  <h2 className="text-lg font-semibold text-clinical-navy">
                    {editingSubjectId ? 'Edit subject' : 'Add a subject'}
                  </h2>
                  <p className="mt-1 text-sm text-ink/60">
                    Suggested names are editable examples, not an official curriculum.
                  </p>
                </CardHeader>
                <CardContent>
                  <form className="grid gap-4 sm:grid-cols-2" onSubmit={submitSubject}>
                    <Input
                      id="subject-name"
                      className="sm:col-span-2"
                      label="Subject name"
                      value={subjectForm.name}
                      onChange={(event) =>
                        setSubjectForm({ ...subjectForm, name: event.target.value })
                      }
                      placeholder="e.g. Human Anatomy"
                      required
                    />
                    <Textarea
                      className="sm:col-span-2"
                      label="Description (optional)"
                      value={subjectForm.description}
                      onChange={(event) =>
                        setSubjectForm({
                          ...subjectForm,
                          description: event.target.value,
                        })
                      }
                      placeholder="What does this subject mean for your current year?"
                      rows={3}
                    />
                    <Select
                      label="Accent color"
                      value={subjectForm.color}
                      onChange={(event) =>
                        setSubjectForm({
                          ...subjectForm,
                          color: event.target.value as SubjectColor,
                        })
                      }
                    >
                      {workspaceOptions.subjectColors.map((color) => (
                        <option key={color.value} value={color.value}>
                          {color.label}
                        </option>
                      ))}
                    </Select>
                    <div className="flex items-end gap-2">
                      <Button disabled={pending} type="submit">
                        {pending
                          ? 'Saving…'
                          : editingSubjectId
                            ? 'Save subject'
                            : 'Add subject'}
                      </Button>
                      {editingSubjectId ? (
                        <Button
                          disabled={pending}
                          onClick={resetSubjectForm}
                          type="button"
                          variant="ghost"
                        >
                          Cancel
                        </Button>
                      ) : null}
                    </div>
                  </form>
                  {subjectError ? (
                    <div className="mt-4">
                      <ErrorMessage>{subjectError}</ErrorMessage>
                    </div>
                  ) : null}
                </CardContent>
              </Card>

              {selectedSubject ? (
                <Card>
                  <CardHeader className="flex flex-wrap items-start justify-between gap-4">
                    <div>
                      <div className="flex items-center gap-2">
                        <span
                          className={`size-3 rounded-full ${workspaceOptions.subjectColors.find((color) => color.value === selectedSubject.color)?.className ?? 'bg-medical-sage'}`}
                        />
                        <h2 className="text-lg font-semibold text-clinical-navy">
                          {selectedSubject.name}
                        </h2>
                      </div>
                      <p className="mt-1 text-sm text-ink/60">
                        {selectedSubject.description ||
                          'Add a description to give this subject a little context.'}
                      </p>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      <Button
                        variant="ghost"
                        onClick={() => beginSubjectEdit(selectedSubject)}
                      >
                        <Edit3 className="size-4" /> Edit
                      </Button>
                      <Button
                        variant="ghost"
                        onClick={() =>
                          setConfirm({ action: 'archive', id: selectedSubject.id })
                        }
                      >
                        <Archive className="size-4" /> Archive
                      </Button>
                      <Button
                        variant="ghost"
                        onClick={() =>
                          setConfirm({
                            action: 'delete-subject',
                            id: selectedSubject.id,
                          })
                        }
                      >
                        <Trash2 className="size-4" /> Delete
                      </Button>
                    </div>
                  </CardHeader>
                  <CardContent>
                    <div className="mb-5 flex items-center justify-between gap-3">
                      <div>
                        <h3 className="font-semibold text-clinical-navy">Topics</h3>
                        <p className="mt-1 text-sm text-ink/60">
                          Order them by the way you actually learn.
                        </p>
                      </div>
                      <StatusBadge tone="success">{`${selectedTopics.filter((topic) => topic.status === 'completed').length}/${selectedTopics.length} complete`}</StatusBadge>
                    </div>
                    {selectedTopics.length ? (
                      <div className="mb-6 space-y-2">
                        {selectedTopics.map((topic, index) => (
                          <div
                            className="flex items-center gap-2 rounded-xl border border-ink/10 p-3"
                            key={topic.id}
                          >
                            <div className="flex flex-col">
                              <button
                                aria-label={`Move ${topic.title} up`}
                                className="rounded p-1 text-ink/45 hover:bg-warm-ivory disabled:opacity-30"
                                disabled={index === 0}
                                onClick={() => void moveTopic(topic.id, -1)}
                                type="button"
                              >
                                <ArrowUp className="size-3.5" />
                              </button>
                              <button
                                aria-label={`Move ${topic.title} down`}
                                className="rounded p-1 text-ink/45 hover:bg-warm-ivory disabled:opacity-30"
                                disabled={index === selectedTopics.length - 1}
                                onClick={() => void moveTopic(topic.id, 1)}
                                type="button"
                              >
                                <ArrowDown className="size-3.5" />
                              </button>
                            </div>
                            <div className="min-w-0 flex-1">
                              <p className="truncate font-medium text-clinical-navy">
                                {topic.title}
                              </p>
                              <StatusBadge
                                tone={
                                  topic.status === 'completed'
                                    ? 'success'
                                    : topic.status === 'in_progress'
                                      ? 'warning'
                                      : 'neutral'
                                }
                              >
                                {workspaceOptions.topicStatuses.find(
                                  (status) => status.value === topic.status,
                                )?.label ?? 'Not started'}
                              </StatusBadge>
                            </div>
                            <Button
                              aria-label={`Edit ${topic.title}`}
                              variant="ghost"
                              onClick={() => {
                                setEditingTopicId(topic.id)
                                setTopicForm({
                                  title: topic.title,
                                  status: topic.status,
                                })
                                setTopicError('')
                              }}
                            >
                              <Edit3 className="size-4" />
                            </Button>
                            <Button
                              aria-label={`Delete ${topic.title}`}
                              variant="ghost"
                              onClick={() =>
                                setConfirm({ action: 'delete-topic', id: topic.id })
                              }
                            >
                              <Trash2 className="size-4" />
                            </Button>
                          </div>
                        ))}
                      </div>
                    ) : (
                      <p className="mb-6 rounded-xl bg-warm-ivory px-4 py-5 text-sm text-ink/60">
                        No topics yet. Add the first one below.
                      </p>
                    )}
                    <form
                      className="grid gap-4 sm:grid-cols-[minmax(0,1fr)_12rem_auto] sm:items-end"
                      onSubmit={submitTopic}
                    >
                      <Input
                        label={editingTopicId ? 'Edit topic' : 'New topic'}
                        value={topicForm.title}
                        onChange={(event) =>
                          setTopicForm({ ...topicForm, title: event.target.value })
                        }
                        placeholder="e.g. Upper limb"
                        required
                      />
                      <Select
                        label="State"
                        value={topicForm.status}
                        onChange={(event) =>
                          setTopicForm({
                            ...topicForm,
                            status: event.target.value as TopicStatus,
                          })
                        }
                      >
                        {workspaceOptions.topicStatuses.map((status) => (
                          <option key={status.value} value={status.value}>
                            {status.label}
                          </option>
                        ))}
                      </Select>
                      <div className="flex gap-2">
                        <Button disabled={pending} type="submit">
                          <Plus className="size-4" />
                          {editingTopicId ? 'Save' : 'Add'}
                        </Button>
                        {editingTopicId ? (
                          <Button
                            disabled={pending}
                            onClick={() => {
                              setEditingTopicId(null)
                              setTopicForm({ title: '', status: 'not_started' })
                            }}
                            type="button"
                            variant="ghost"
                          >
                            Cancel
                          </Button>
                        ) : null}
                      </div>
                    </form>
                    {topicError ? (
                      <div className="mt-4">
                        <ErrorMessage>{topicError}</ErrorMessage>
                      </div>
                    ) : null}
                  </CardContent>
                </Card>
              ) : (
                <NoRecords
                  action={
                    <Button
                      variant="secondary"
                      onClick={() => document.getElementById('subject-name')?.focus()}
                    >
                      <Plus className="size-4" /> Add your first subject
                    </Button>
                  }
                  description="Subjects keep topics and tasks connected without assuming a particular university syllabus."
                  title="Choose or add a subject"
                />
              )}
            </div>
          </div>
          <ConfirmDialog
            confirmLabel={confirm?.action === 'archive' ? 'Archive subject' : 'Delete'}
            description={
              confirm?.action === 'archive'
                ? 'Archiving hides this subject from active planning while preserving its records.'
                : 'This cannot be undone. Related topics and records may be removed by the database relationships.'
            }
            error={confirmError}
            onCancel={() => {
              setConfirm(null)
              setConfirmError('')
            }}
            onConfirm={() => void confirmAction()}
            open={Boolean(confirm)}
            pending={pending}
            title={
              confirm?.action === 'archive'
                ? 'Archive this subject?'
                : 'Delete this record?'
            }
          />
        </>
      ) : null}
    </DataState>
  )
}
