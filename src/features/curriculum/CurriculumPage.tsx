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
import { Link, useSearchParams } from 'react-router-dom'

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
  'Histology and Embryology',
  'Medical Biology',
  'Medical Chemistry',
  'Biophysics',
  'Latin and Medical Terminology',
  'Physiology',
  'Biochemistry',
]
const firstYearStarterSubjects = [
  {
    name: 'Anatomy',
    description:
      'Human body structure, anatomical terminology, and regional relationships.',
    color: 'sage' as SubjectColor,
  },
  {
    name: 'Histology and Embryology',
    description:
      'Microscopic structure of tissues and the foundations of human development.',
    color: 'teal' as SubjectColor,
  },
  {
    name: 'Medical Biology',
    description:
      'Cell biology, genetics, and biological foundations relevant to medicine.',
    color: 'navy' as SubjectColor,
  },
  {
    name: 'Medical Chemistry',
    description: 'Chemical principles and reactions used in the medical sciences.',
    color: 'sand' as SubjectColor,
  },
  {
    name: 'Biophysics',
    description:
      'Physical principles and measurement methods used in biological systems.',
    color: 'plum' as SubjectColor,
  },
  {
    name: 'Latin and Medical Terminology',
    description: 'Latin roots, prefixes, suffixes, and standard medical vocabulary.',
    color: 'sage' as SubjectColor,
  },
]
const blankSubject = { name: '', description: '', color: 'sage' as SubjectColor }

function topicContextHref(
  path: string,
  subjectId: string,
  topicId: string,
  title?: string,
) {
  const params = new URLSearchParams()
  if (path === '/app/ai-tutor') params.set('operation', 'chat')
  else {
    if (path === '/app/study-plan') params.set('new', '1')
    params.set('intent', 'create')
    if (path === '/app/flashcards' || path === '/app/quizzes')
      params.set('generate', '1')
  }
  params.set('subjectId', subjectId)
  params.set('topicId', topicId)
  if (title) params.set('title', title)
  return `${path}?${params.toString()}`
}

export function CurriculumPage() {
  const workspace = useStudyWorkspace()
  const data = workspace.data
  const [searchParams, setSearchParams] = useSearchParams()
  const [editingSubjectId, setEditingSubjectId] = useState<string | null>(null)
  const [subjectForm, setSubjectForm] = useState(blankSubject)
  const [subjectError, setSubjectError] = useState('')
  const [curriculumNotice, setCurriculumNotice] = useState('')
  const [subjectFormOpen, setSubjectFormOpen] = useState(false)
  const [subjectQuery, setSubjectQuery] = useState('')
  const [topicForm, setTopicForm] = useState({
    title: '',
    status: 'not_started' as TopicStatus,
  })
  const [editingTopicId, setEditingTopicId] = useState<string | null>(null)
  const [topicError, setTopicError] = useState('')
  const [topicFormOpen, setTopicFormOpen] = useState(false)
  const [topicQuery, setTopicQuery] = useState('')
  const [pending, setPending] = useState(false)
  const [confirm, setConfirm] = useState<{
    action: 'archive' | 'delete-subject' | 'delete-topic'
    id: string
  } | null>(null)
  const [confirmError, setConfirmError] = useState('')

  const activeSubjects = data?.subjects.filter((subject) => !subject.archived) ?? []
  const archivedSubjects = data?.subjects.filter((subject) => subject.archived) ?? []
  const requestedTopicId = searchParams.get('topicId') ?? ''
  const linkedTopic = data?.topics.find(
    (topic) => topic.id === requestedTopicId && !topic.archived,
  )
  const requestedSubjectId =
    searchParams.get('subjectId') ?? linkedTopic?.subject_id ?? ''
  const selectedSubject =
    activeSubjects.find((subject) => subject.id === requestedSubjectId) ??
    activeSubjects[0]
  const selectedSubjectId = selectedSubject?.id ?? ''
  const selectedTopics =
    data?.topics
      .filter((topic) => topic.subject_id === selectedSubject?.id && !topic.archived)
      .sort((a, b) => a.position - b.position || a.title.localeCompare(b.title)) ?? []
  const normalizedSubjectQuery = subjectQuery.trim().toLowerCase()
  const visibleSubjects = activeSubjects.filter(
    (subject) =>
      !normalizedSubjectQuery ||
      `${subject.name} ${subject.description}`
        .toLowerCase()
        .includes(normalizedSubjectQuery),
  )
  const normalizedTopicQuery = topicQuery.trim().toLowerCase()
  const visibleTopics = selectedTopics.filter(
    (topic) =>
      !normalizedTopicQuery || topic.title.toLowerCase().includes(normalizedTopicQuery),
  )

  function beginSubjectEdit(subject: (typeof activeSubjects)[number]) {
    setEditingSubjectId(subject.id)
    setSubjectForm({
      name: subject.name,
      description: subject.description,
      color: subject.color,
    })
    setSubjectError('')
    setSubjectFormOpen(true)
  }

  function resetSubjectForm() {
    setEditingSubjectId(null)
    setSubjectForm(blankSubject)
    setSubjectError('')
    setSubjectFormOpen(false)
  }

  function selectSubject(id: string) {
    setSearchParams((current) => {
      const next = new URLSearchParams(current)
      next.set('subjectId', id)
      const topicId = next.get('topicId')
      if (
        topicId &&
        data?.topics.some((topic) => topic.id === topicId && topic.subject_id !== id)
      ) {
        next.delete('topicId')
      }
      return next
    })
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
      setSearchParams((current) => {
        const next = new URLSearchParams(current)
        next.set('subjectId', result.id)
        next.delete('topicId')
        return next
      })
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
      setTopicFormOpen(false)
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
      if (confirm.id === selectedSubjectId) {
        setSearchParams((current) => {
          const next = new URLSearchParams(current)
          next.delete('subjectId')
          next.delete('topicId')
          return next
        })
      }
      setConfirm(null)
      resetSubjectForm()
      setEditingTopicId(null)
      setTopicForm({ title: '', status: 'not_started' })
      setTopicFormOpen(false)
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

  async function addFirstYearStarterSet() {
    if (!data) return
    setPending(true)
    setSubjectError('')
    setCurriculumNotice('')
    const existingNames = new Set(
      data.subjects.map((subject) => subject.name.trim().toLocaleLowerCase()),
    )
    let added = 0
    try {
      for (const subject of firstYearStarterSubjects) {
        if (existingNames.has(subject.name.toLocaleLowerCase())) continue
        await createSubject({ ...subject, position: activeSubjects.length + added })
        existingNames.add(subject.name.toLocaleLowerCase())
        added += 1
      }
      setCurriculumNotice(
        added
          ? `Added ${added} first-year foundation subjects. You can rename or remove any subject to match the current university timetable.`
          : 'These starter subjects are already in your curriculum.',
      )
      await workspace.reload()
    } catch (error) {
      setSubjectError(
        studyErrorMessage(
          error,
          'The starter subjects could not all be added. Reload to check what was saved.',
        ),
      )
      await workspace.reload()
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
                  <p className="mt-1 text-sm text-ink-muted">
                    Only add what belongs to your course.
                  </p>
                </div>
                <BookOpen className="size-5 text-muted-teal" />
              </CardHeader>
              <CardContent className="space-y-2">
                <Input
                  id="subject-search"
                  label="Search subjects"
                  placeholder="Search your subjects"
                  value={subjectQuery}
                  onChange={(event) => setSubjectQuery(event.target.value)}
                />
                {visibleSubjects.map((subject) => (
                  <button
                    aria-pressed={selectedSubject?.id === subject.id}
                    className={`flex min-h-11 w-full items-center gap-3 rounded-xl border p-3 text-left transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-muted-teal motion-reduce:transition-none ${selectedSubject?.id === subject.id ? 'border-muted-teal bg-soft-teal' : 'border-ink/10 hover:bg-warm-ivory'}`}
                    key={subject.id}
                    onClick={() => selectSubject(subject.id)}
                    type="button"
                  >
                    <span
                      className={`size-3 shrink-0 rounded-full ${workspaceOptions.subjectColors.find((color) => color.value === subject.color)?.className ?? 'bg-medical-sage'}`}
                    />
                    <span className="min-w-0 flex-1">
                      <span className="block break-words font-medium text-clinical-navy">
                        {subject.name}
                      </span>
                      <span className="block text-xs text-ink-muted">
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
                  <p className="rounded-xl bg-warm-ivory px-3 py-4 text-sm text-ink-muted">
                    No subjects yet. Add one below or select a suggestion.
                  </p>
                ) : null}
                {activeSubjects.length > 0 && !visibleSubjects.length ? (
                  <p className="rounded-xl bg-warm-ivory px-3 py-4 text-sm text-ink-muted">
                    No subjects match that search.
                  </p>
                ) : null}
                {archivedSubjects.length ? (
                  <details className="border-t border-ink/10 pt-4">
                    <summary className="flex min-h-11 cursor-pointer list-none items-center text-sm font-semibold text-clinical-navy">
                      Archived subjects ({archivedSubjects.length})
                    </summary>
                    <div className="mt-3 space-y-2">
                      {archivedSubjects.map((subject) => (
                        <div
                          className="flex items-center gap-2 rounded-xl bg-warm-ivory px-3 py-2"
                          key={subject.id}
                        >
                          <span className="min-w-0 flex-1 break-words text-sm text-ink-muted">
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
                  <div className="mb-3 space-y-2">
                    <p className="text-xs font-semibold uppercase tracking-[0.14em] text-ink-muted">
                      First-year MBBS starter set
                    </p>
                    <p className="text-xs leading-relaxed text-ink-muted">
                      Common foundation subjects only—not a verified university
                      timetable. Existing subjects are kept and duplicates are skipped.
                    </p>
                    <Button
                      disabled={pending}
                      onClick={() => void addFirstYearStarterSet()}
                    >
                      {pending ? 'Adding subjects…' : 'Add first-year starter subjects'}
                    </Button>
                    {curriculumNotice ? (
                      <p className="text-sm text-muted-teal" role="status">
                        {curriculumNotice}
                      </p>
                    ) : null}
                  </div>
                  <p className="mb-3 text-xs font-semibold uppercase tracking-[0.14em] text-ink-muted">
                    Add one subject
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {suggestedSubjects.map((name) => (
                      <button
                        className="min-h-11 rounded-full border border-ink/10 px-3 py-1.5 text-xs text-ink-muted hover:border-muted-teal hover:text-clinical-navy focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-muted-teal"
                        key={name}
                        onClick={() => {
                          setSubjectForm({ ...blankSubject, name })
                          setEditingSubjectId(null)
                          setSubjectFormOpen(true)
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
                <details
                  open={
                    subjectFormOpen ||
                    !activeSubjects.length ||
                    Boolean(editingSubjectId) ||
                    Boolean(subjectForm.name) ||
                    Boolean(subjectError)
                  }
                  onToggle={(event) => setSubjectFormOpen(event.currentTarget.open)}
                >
                  <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-4 p-5 sm:p-6">
                    <div className="min-w-0">
                      <h2 className="text-lg font-semibold text-clinical-navy">
                        {editingSubjectId ? 'Edit subject' : 'Add a subject'}
                      </h2>
                      <p className="mt-1 text-sm text-ink-muted">
                        Keep the map focused on the subjects you are actually studying.
                      </p>
                    </div>
                    <Plus
                      aria-hidden="true"
                      className="size-5 shrink-0 text-muted-teal"
                    />
                  </summary>
                  <CardContent>
                    <form
                      className="grid gap-4 sm:grid-cols-2"
                      onSubmit={submitSubject}
                    >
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
                        hint="A short note can remind you why this subject matters this term."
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
                </details>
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
                      <p className="mt-1 text-sm text-ink-muted">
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
                        <p className="mt-1 text-sm text-ink-muted">
                          Order them by the way you actually learn.
                        </p>
                      </div>
                      <StatusBadge tone="success">{`${selectedTopics.filter((topic) => topic.status === 'completed').length}/${selectedTopics.length} complete`}</StatusBadge>
                    </div>
                    <Input
                      id="topic-search"
                      label="Search topics"
                      placeholder="Search this subject's topics"
                      value={topicQuery}
                      onChange={(event) => setTopicQuery(event.target.value)}
                    />
                    {selectedTopics.length ? (
                      visibleTopics.length ? (
                        <div className="mb-6 space-y-2">
                          {visibleTopics.map((topic) => {
                            const index = selectedTopics.findIndex(
                              (item) => item.id === topic.id,
                            )
                            const isLinkedTopic = topic.id === requestedTopicId
                            return (
                              <div
                                className={`grid min-w-0 gap-3 rounded-xl border p-3 sm:grid-cols-[auto_minmax(0,1fr)_auto] sm:items-center ${isLinkedTopic ? 'border-muted-teal bg-soft-teal/40' : 'border-ink/10'}`}
                                key={topic.id}
                              >
                                <div className="flex shrink-0 items-center gap-1 sm:flex-col">
                                  <button
                                    aria-label={`Move ${topic.title} up`}
                                    className="grid min-h-11 min-w-11 place-items-center rounded text-ink-muted hover:bg-warm-ivory disabled:opacity-30"
                                    disabled={index === 0}
                                    onClick={() => void moveTopic(topic.id, -1)}
                                    type="button"
                                  >
                                    <ArrowUp className="size-3.5" />
                                  </button>
                                  <button
                                    aria-label={`Move ${topic.title} down`}
                                    className="grid min-h-11 min-w-11 place-items-center rounded text-ink-muted hover:bg-warm-ivory disabled:opacity-30"
                                    disabled={index === selectedTopics.length - 1}
                                    onClick={() => void moveTopic(topic.id, 1)}
                                    type="button"
                                  >
                                    <ArrowDown className="size-3.5" />
                                  </button>
                                </div>
                                <div className="min-w-0">
                                  <p className="break-words font-medium text-clinical-navy">
                                    {topic.title}
                                  </p>
                                  <div className="mt-1 flex flex-wrap items-center gap-2">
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
                                    {isLinkedTopic ? (
                                      <span className="text-xs font-semibold text-muted-teal">
                                        Selected topic
                                      </span>
                                    ) : null}
                                  </div>
                                </div>
                                <div className="flex shrink-0 flex-wrap justify-end gap-1 sm:justify-start">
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
                                      setTopicFormOpen(true)
                                    }}
                                  >
                                    <Edit3 className="size-4" />
                                  </Button>
                                  <Button
                                    aria-label={`Delete ${topic.title}`}
                                    variant="ghost"
                                    onClick={() =>
                                      setConfirm({
                                        action: 'delete-topic',
                                        id: topic.id,
                                      })
                                    }
                                  >
                                    <Trash2 className="size-4" />
                                  </Button>
                                </div>
                                <div className="flex min-w-0 flex-wrap items-center gap-2 border-t border-ink/10 pt-3 sm:col-span-3">
                                  <span className="text-xs font-semibold text-ink-muted">
                                    Keep learning
                                  </span>
                                  <Link
                                    className="inline-flex min-h-11 items-center rounded-xl border border-ink/10 px-3 py-2 text-sm font-semibold text-clinical-navy hover:bg-warm-ivory"
                                    to={topicContextHref(
                                      '/app/ai-tutor',
                                      selectedSubject.id,
                                      topic.id,
                                    )}
                                  >
                                    Ask tutor
                                  </Link>
                                  <Link
                                    className="inline-flex min-h-11 items-center rounded-xl border border-ink/10 px-3 py-2 text-sm font-semibold text-clinical-navy hover:bg-warm-ivory"
                                    to={topicContextHref(
                                      '/app/flashcards',
                                      selectedSubject.id,
                                      topic.id,
                                    )}
                                  >
                                    Make flashcards
                                  </Link>
                                  <Link
                                    className="inline-flex min-h-11 items-center rounded-xl border border-ink/10 px-3 py-2 text-sm font-semibold text-clinical-navy hover:bg-warm-ivory"
                                    to={topicContextHref(
                                      '/app/quizzes',
                                      selectedSubject.id,
                                      topic.id,
                                    )}
                                  >
                                    Practice quiz
                                  </Link>
                                  <Link
                                    className="inline-flex min-h-11 items-center rounded-xl border border-ink/10 px-3 py-2 text-sm font-semibold text-clinical-navy hover:bg-warm-ivory"
                                    to={topicContextHref(
                                      '/app/study-plan',
                                      selectedSubject.id,
                                      topic.id,
                                      topic.title,
                                    )}
                                  >
                                    Plan a task
                                  </Link>
                                </div>
                              </div>
                            )
                          })}
                        </div>
                      ) : (
                        <p className="mb-6 rounded-xl bg-warm-ivory px-4 py-5 text-sm text-ink-muted">
                          No topics match that search.
                        </p>
                      )
                    ) : (
                      <p className="mb-6 rounded-xl bg-warm-ivory px-4 py-5 text-sm text-ink-muted">
                        No topics yet. Add the first one below.
                      </p>
                    )}
                    <details
                      className="rounded-xl border border-ink/10"
                      open={
                        topicFormOpen ||
                        !selectedTopics.length ||
                        Boolean(editingTopicId) ||
                        Boolean(topicForm.title) ||
                        Boolean(topicError)
                      }
                      onToggle={(event) => setTopicFormOpen(event.currentTarget.open)}
                    >
                      <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-3 px-4 py-3">
                        <span className="min-w-0">
                          <span className="block font-semibold text-clinical-navy">
                            {editingTopicId ? 'Edit topic' : 'Add a topic'}
                          </span>
                          <span className="mt-1 block text-xs text-ink-muted">
                            Add one small, specific thing to learn.
                          </span>
                        </span>
                        <Plus
                          aria-hidden="true"
                          className="size-5 shrink-0 text-muted-teal"
                        />
                      </summary>
                      <div className="border-t border-ink/10 p-4">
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
                          <div className="flex flex-wrap gap-2">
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
                                  setTopicFormOpen(false)
                                }}
                                type="button"
                                variant="ghost"
                              >
                                Cancel
                              </Button>
                            ) : null}
                          </div>
                        </form>
                      </div>
                    </details>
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
                : 'This cannot be undone. Deleting the subject also removes its topics and connected study records.'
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
