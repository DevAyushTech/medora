import {
  CalendarDays,
  Check,
  ChevronDown,
  Circle,
  Clock3,
  Edit3,
  Filter,
  Plus,
  Trash2,
} from 'lucide-react'
import { useMemo, useState } from 'react'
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
import { useNow } from '../../hooks/useNow'
import { studyErrorMessage } from '../../lib/errors'
import {
  formatDateOnly,
  formatTaskDue,
  isTaskComplete,
  isTaskOverdue,
  localDateTimeParts,
  weekDateKeys,
} from '../../lib/date'
import {
  createTask,
  deleteTask,
  updateTask,
  updateTaskStatus,
  workspaceOptions,
} from '../../lib/data/study'
import type { TaskPriority, TaskStatus } from '../../types/database'
import { filterAndSortTasks, type TaskDateFilter } from './taskFilters'

type TaskForm = {
  title: string
  description: string
  subjectId: string
  topicId: string
  dueDate: string
  dueTime: string
  priority: TaskPriority
  status: TaskStatus
  estimatedMinutes: string
  actualMinutes: string
}

const blankTask: TaskForm = {
  title: '',
  description: '',
  subjectId: '',
  topicId: '',
  dueDate: '',
  dueTime: '',
  priority: 'medium',
  status: 'pending',
  estimatedMinutes: '',
  actualMinutes: '',
}

function parseTaskDateFilter(value: string | null): TaskDateFilter {
  return value === 'today' || value === 'upcoming' || value === 'overdue'
    ? value
    : 'all'
}

function revisionPlanHref(subjectId: string, topicId: string) {
  const params = new URLSearchParams()
  params.set('operation', 'revision_plan')
  params.set('subjectId', subjectId)
  if (topicId) params.set('topicId', topicId)
  return `/app/ai-tutor?${params.toString()}`
}

export function StudyPlanPage() {
  const workspace = useStudyWorkspace()
  const data = workspace.data
  const [searchParams, setSearchParams] = useSearchParams()
  const linkedSubjectId = searchParams.get('subjectId') ?? ''
  const linkedTopicId = searchParams.get('topicId') ?? ''
  const linkedTitle = searchParams.get('title') ?? ''
  const [form, setForm] = useState<TaskForm>(() => ({
    ...blankTask,
    title: linkedTitle,
    subjectId: linkedSubjectId,
    topicId: linkedTopicId,
  }))
  const [editingId, setEditingId] = useState<string | null>(null)
  const [formError, setFormError] = useState('')
  const [planTab, setPlanTab] = useState<'all' | 'planner' | 'editor'>('all')
  const [formOpen, setFormOpen] = useState(
    () =>
      searchParams.get('new') === '1' ||
      Boolean(linkedTitle || linkedSubjectId || linkedTopicId),
  )
  const [advancedOpen, setAdvancedOpen] = useState(false)
  const [statusFilter, setStatusFilter] = useState<'all' | TaskStatus>('all')
  const [priorityFilter, setPriorityFilter] = useState<'all' | TaskPriority>('all')
  const [subjectFilter, setSubjectFilter] = useState('all')
  const [pending, setPending] = useState(false)
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null)
  const [confirmError, setConfirmError] = useState('')
  const filter = parseTaskDateFilter(
    searchParams.get('date') ??
      searchParams.get('dateFilter') ??
      searchParams.get('filter'),
  )
  const timezone = data?.preferences.timezone ?? 'UTC'
  const dateFormat = data?.preferences.date_format ?? 'long'
  const now = useNow()

  const topicsForForm =
    data?.topics.filter(
      (topic) =>
        !topic.archived &&
        data?.subjects.some(
          (subject) => subject.id === topic.subject_id && !subject.archived,
        ) &&
        (!form.subjectId || topic.subject_id === form.subjectId),
    ) ?? []
  const filteredTasks = useMemo(
    () =>
      data
        ? filterAndSortTasks(data.tasks, {
            date: filter,
            now,
            priority: priorityFilter,
            status: statusFilter,
            subjectId: subjectFilter,
            timezone,
          })
        : [],
    [data, filter, now, priorityFilter, statusFilter, subjectFilter, timezone],
  )
  const week = weekDateKeys(now, timezone, data?.preferences.week_start ?? 1)

  function updateForm<K extends keyof TaskForm>(key: K, value: TaskForm[K]) {
    setForm((current) => ({ ...current, [key]: value }))
  }

  function editTask(task: NonNullable<typeof data>['tasks'][number]) {
    setEditingId(task.id)
    setFormOpen(true)
    setAdvancedOpen(false)
    setForm({
      title: task.title,
      description: task.description,
      subjectId: task.subject_id ?? '',
      topicId: task.topic_id ?? '',
      dueDate: task.due_date ?? '',
      dueTime: task.due_time?.slice(0, 5) ?? '',
      priority: task.priority,
      status: task.status,
      estimatedMinutes: task.estimated_minutes?.toString() ?? '',
      actualMinutes: task.actual_minutes?.toString() ?? '',
    })
    setFormError('')
    window.scrollTo({
      top: 0,
      behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches
        ? 'auto'
        : 'smooth',
    })
  }

  function resetForm() {
    setEditingId(null)
    setForm(blankTask)
    setFormError('')
    setFormOpen(false)
    setAdvancedOpen(false)
  }

  function changeDateFilter(value: TaskDateFilter) {
    setSearchParams((current) => {
      const next = new URLSearchParams(current)
      next.delete('dateFilter')
      if (value === 'all') next.delete('date')
      if (value === 'all') next.delete('filter')
      else next.set('date', value)
      return next
    })
  }

  async function submitTask(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setPending(true)
    setFormError('')
    try {
      const payload = {
        title: form.title,
        description: form.description,
        subjectId: form.subjectId || null,
        topicId: form.topicId || null,
        dueDate: form.dueDate || null,
        dueTime: form.dueTime || null,
        priority: form.priority,
        status: form.status,
        estimatedMinutes: form.estimatedMinutes ? Number(form.estimatedMinutes) : null,
        actualMinutes: form.actualMinutes ? Number(form.actualMinutes) : null,
      }
      if (editingId) await updateTask(editingId, payload)
      else await createTask(payload)
      resetForm()
      await workspace.reload()
    } catch (error) {
      setFormError(studyErrorMessage(error, 'Task could not be saved.'))
    } finally {
      setPending(false)
    }
  }

  async function setStatus(id: string, status: TaskStatus) {
    setFormError('')
    try {
      await updateTaskStatus(id, status)
      await workspace.reload()
    } catch (error) {
      setFormError(studyErrorMessage(error, 'Task status could not be updated.'))
    }
  }

  async function confirmDelete() {
    if (!confirmDeleteId) return
    setPending(true)
    setConfirmError('')
    try {
      await deleteTask(confirmDeleteId)
      setConfirmDeleteId(null)
      setConfirmError('')
      await workspace.reload()
    } catch (error) {
      setConfirmError(studyErrorMessage(error, 'Task could not be deleted.'))
      setFormError(studyErrorMessage(error, 'Task could not be deleted.'))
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
            description="A suggested weekday sequence is preloaded across your first-year topics. Move dates around to fit your real lecture timetable and mark each session complete as you study."
            eyebrow="Year 1 · Study roadmap"
            title="Your study plan is ready."
          />
          <div
            className="mb-4 flex flex-wrap gap-2"
            role="tablist"
            aria-label="Study plan sections"
          >
            <Button
              role="tab"
              aria-selected={planTab === 'all'}
              variant={planTab === 'all' ? 'primary' : 'secondary'}
              onClick={() => setPlanTab('all')}
            >
              All
            </Button>
            <Button
              role="tab"
              aria-selected={planTab === 'planner'}
              variant={planTab === 'planner' ? 'primary' : 'secondary'}
              onClick={() => setPlanTab('planner')}
            >
              Planner & tasks
            </Button>
            <Button
              role="tab"
              aria-selected={planTab === 'editor'}
              variant={planTab === 'editor' ? 'primary' : 'secondary'}
              onClick={() => setPlanTab('editor')}
            >
              Add or edit task
            </Button>
          </div>
          <div hidden={planTab !== 'all' && planTab !== 'editor'}>
            <Card className="mb-6">
              <CardHeader className="flex items-start justify-between gap-4">
                <div className="min-w-0">
                  <h2 className="text-lg font-semibold text-clinical-navy">
                    {editingId ? 'Edit task' : 'Add a task'}
                  </h2>
                  <p className="mt-1 text-sm text-ink-muted">
                    Choose the next useful step, then give it a day if you know one.
                  </p>
                </div>
                <div className="flex shrink-0 flex-wrap items-center justify-end gap-2">
                  {form.subjectId ? (
                    <Link
                      className="inline-flex min-h-11 items-center rounded-xl border border-ink/10 px-3 py-2 text-sm font-semibold text-clinical-navy hover:bg-warm-ivory"
                      to={revisionPlanHref(form.subjectId, form.topicId)}
                    >
                      Draft with AI
                    </Link>
                  ) : null}
                  <CalendarDays className="size-5 text-muted-teal" />
                </div>
              </CardHeader>
              <details
                open={
                  formOpen ||
                  Boolean(editingId) ||
                  Boolean(
                    form.title || form.description || form.subjectId || form.topicId,
                  ) ||
                  Boolean(form.dueDate || form.dueTime || formError) ||
                  !data.tasks.length
                }
                onToggle={(event) => setFormOpen(event.currentTarget.open)}
              >
                <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-3 px-5 py-4 sm:px-6">
                  <span className="min-w-0">
                    <span className="block font-semibold text-clinical-navy">
                      {editingId ? 'Edit task details' : 'Open task form'}
                    </span>
                    <span className="mt-1 block text-xs text-ink-muted">
                      {editingId
                        ? 'Update the parts that changed.'
                        : 'Keep optional planning details tucked away until you need them.'}
                    </span>
                  </span>
                  <Plus
                    aria-hidden="true"
                    className="size-5 shrink-0 text-muted-teal"
                  />
                </summary>
                <CardContent>
                  <form className="grid gap-4 md:grid-cols-2" onSubmit={submitTask}>
                    <Input
                      className="md:col-span-2"
                      label="Task title"
                      value={form.title}
                      onChange={(event) => updateForm('title', event.target.value)}
                      placeholder="e.g. Review brachial plexus notes"
                      required
                    />
                    <Select
                      label="Subject (optional)"
                      value={form.subjectId}
                      onChange={(event) => {
                        updateForm('subjectId', event.target.value)
                        if (
                          form.topicId &&
                          !data.topics.some(
                            (topic) =>
                              topic.id === form.topicId &&
                              topic.subject_id === event.target.value,
                          )
                        )
                          updateForm('topicId', '')
                      }}
                    >
                      <option value="">General study</option>
                      {data.subjects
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
                      onChange={(event) => updateForm('topicId', event.target.value)}
                      disabled={!form.subjectId}
                    >
                      <option value="">No specific topic</option>
                      {topicsForForm.map((topic) => (
                        <option key={topic.id} value={topic.id}>
                          {topic.title}
                        </option>
                      ))}
                    </Select>
                    <Input
                      label="Due date"
                      hint="Pick the day you want this task to be ready for."
                      type="date"
                      value={form.dueDate}
                      onChange={(event) => updateForm('dueDate', event.target.value)}
                    />
                    <Input
                      label="Due time (optional)"
                      type="time"
                      value={form.dueTime}
                      onChange={(event) => updateForm('dueTime', event.target.value)}
                    />
                    <details
                      className="rounded-xl border border-ink/10 md:col-span-2"
                      open={advancedOpen}
                      onToggle={(event) => setAdvancedOpen(event.currentTarget.open)}
                    >
                      <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-3 px-4 py-3">
                        <span className="min-w-0">
                          <span className="block font-semibold text-clinical-navy">
                            More task details
                          </span>
                          <span className="mt-1 block text-xs text-ink-muted">
                            Notes, priority, status, and time estimates.
                          </span>
                        </span>
                        <Plus
                          aria-hidden="true"
                          className="size-5 shrink-0 text-muted-teal"
                        />
                      </summary>
                      <div className="grid gap-4 border-t border-ink/10 p-4 md:grid-cols-2">
                        <Textarea
                          className="md:col-span-2"
                          label="Study note (optional)"
                          value={form.description}
                          onChange={(event) =>
                            updateForm('description', event.target.value)
                          }
                          placeholder="Add the resource or reminder that will help you start."
                          rows={3}
                        />
                        <Select
                          label="Priority"
                          value={form.priority}
                          onChange={(event) =>
                            updateForm('priority', event.target.value as TaskPriority)
                          }
                        >
                          {workspaceOptions.taskPriorities.map((item) => (
                            <option key={item.value} value={item.value}>
                              {item.label}
                            </option>
                          ))}
                        </Select>
                        <Select
                          label="Status"
                          value={form.status}
                          onChange={(event) =>
                            updateForm('status', event.target.value as TaskStatus)
                          }
                        >
                          {workspaceOptions.taskStatuses.map((item) => (
                            <option key={item.value} value={item.value}>
                              {item.label}
                            </option>
                          ))}
                        </Select>
                        <Input
                          label="Estimated minutes (optional)"
                          inputMode="numeric"
                          min={1}
                          max={1440}
                          type="number"
                          value={form.estimatedMinutes}
                          onChange={(event) =>
                            updateForm('estimatedMinutes', event.target.value)
                          }
                        />
                        <Input
                          label="Actual minutes (optional)"
                          inputMode="numeric"
                          min={1}
                          max={1440}
                          type="number"
                          value={form.actualMinutes}
                          onChange={(event) =>
                            updateForm('actualMinutes', event.target.value)
                          }
                        />
                      </div>
                    </details>
                    <div className="flex flex-wrap gap-2 md:col-span-2">
                      <Button disabled={pending} type="submit">
                        <Plus className="size-4" />
                        {pending ? 'Saving…' : editingId ? 'Save task' : 'Add task'}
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
                  {formError ? (
                    <div className="mt-4">
                      <ErrorMessage>{formError}</ErrorMessage>
                    </div>
                  ) : null}
                </CardContent>
              </details>
            </Card>
          </div>
          <div hidden={planTab !== 'all' && planTab !== 'planner'}>
            <Card className="mb-6">
              <CardHeader>
                <div className="flex items-start gap-3">
                  <Filter className="mt-1 size-5 text-muted-teal" />
                  <div>
                    <h2 className="text-lg font-semibold text-clinical-navy">
                      Planner view
                    </h2>
                    <p className="mt-1 text-sm text-ink-muted">
                      Filter your plan by the day, energy, or priority you need right
                      now.
                    </p>
                  </div>
                </div>
              </CardHeader>
              <CardContent>
                <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
                  <Select
                    label="Date"
                    value={filter}
                    onChange={(event) =>
                      changeDateFilter(event.target.value as TaskDateFilter)
                    }
                  >
                    <option value="all">All tasks</option>
                    <option value="today">Today</option>
                    <option value="upcoming">Upcoming</option>
                    <option value="overdue">Overdue</option>
                  </Select>
                  <Select
                    label="Priority"
                    value={priorityFilter}
                    onChange={(event) =>
                      setPriorityFilter(event.target.value as typeof priorityFilter)
                    }
                  >
                    <option value="all">All priorities</option>
                    {workspaceOptions.taskPriorities.map((item) => (
                      <option key={item.value} value={item.value}>
                        {item.label}
                      </option>
                    ))}
                  </Select>
                  <Select
                    label="Status"
                    value={statusFilter}
                    onChange={(event) =>
                      setStatusFilter(event.target.value as typeof statusFilter)
                    }
                  >
                    <option value="all">All statuses</option>
                    {workspaceOptions.taskStatuses.map((item) => (
                      <option key={item.value} value={item.value}>
                        {item.label}
                      </option>
                    ))}
                  </Select>
                  <Select
                    label="Subject"
                    value={subjectFilter}
                    onChange={(event) => setSubjectFilter(event.target.value)}
                  >
                    <option value="all">All subjects</option>
                    {data.subjects.map((subject) => (
                      <option key={subject.id} value={subject.id}>
                        {subject.name}
                      </option>
                    ))}
                  </Select>
                </div>
              </CardContent>
            </Card>

            <Card className="mb-6">
              <CardHeader>
                <h2 className="text-lg font-semibold text-clinical-navy">This week</h2>
                <p className="mt-1 text-sm text-ink-muted">
                  A lightweight agenda based on saved due dates.
                </p>
              </CardHeader>
              <CardContent>
                <div className="grid gap-2 sm:grid-cols-7">
                  {week.map((date) => {
                    const dayTasks = data.tasks.filter((task) => task.due_date === date)
                    const isToday = date === localDateTimeParts(now, timezone).date
                    return (
                      <div
                        className={`min-h-24 rounded-xl border p-3 ${isToday ? 'border-muted-teal bg-soft-teal' : 'border-ink/10 bg-warm-ivory/50'}`}
                        key={date}
                      >
                        <p className="text-xs font-semibold text-clinical-navy">
                          {formatDateOnly(date, 'short')}
                        </p>
                        <p className="mt-2 text-xs text-ink-muted">
                          {dayTasks.length} {dayTasks.length === 1 ? 'task' : 'tasks'}
                        </p>
                        {dayTasks.slice(0, 2).map((task) => (
                          <p
                            className="mt-2 break-words text-xs text-ink-muted"
                            key={task.id}
                          >
                            {task.title}
                          </p>
                        ))}
                        {dayTasks.length > 2 ? (
                          <p className="mt-1 text-xs text-muted-teal">
                            +{dayTasks.length - 2} more
                          </p>
                        ) : null}
                      </div>
                    )
                  })}
                </div>
              </CardContent>
            </Card>

            {filteredTasks.length ? (
              <div className="space-y-3">
                {filteredTasks.map((task) => (
                  <TaskItem
                    key={task.id}
                    task={task}
                    dateFormat={dateFormat}
                    timezone={timezone}
                    onEdit={() => editTask(task)}
                    onDelete={() => setConfirmDeleteId(task.id)}
                    onStatus={(status) => void setStatus(task.id, status)}
                  />
                ))}
              </div>
            ) : (
              <NoRecords
                action={
                  <Button
                    variant="secondary"
                    onClick={() => {
                      resetForm()
                      setFormOpen(true)
                      window.scrollTo({
                        top: 0,
                        behavior: window.matchMedia('(prefers-reduced-motion: reduce)')
                          .matches
                          ? 'auto'
                          : 'smooth',
                      })
                    }}
                  >
                    <Plus className="size-4" /> Add a task
                  </Button>
                }
                description={
                  data.tasks.length
                    ? 'No tasks match these filters. Try a wider view or add a new task.'
                    : 'Start with one small, specific task. You can add a due date when you know it.'
                }
                title={
                  data.tasks.length ? 'No matching tasks' : 'Your planner is empty'
                }
              />
            )}
          </div>
          <ConfirmDialog
            confirmLabel="Delete task"
            description="This task and its saved planning information will be permanently removed."
            error={confirmError}
            onCancel={() => {
              setConfirmDeleteId(null)
              setConfirmError('')
            }}
            onConfirm={() => void confirmDelete()}
            open={Boolean(confirmDeleteId)}
            pending={pending}
            title="Delete this task?"
          />
        </>
      ) : null}
    </DataState>
  )
}

function TaskItem({
  dateFormat,
  onDelete,
  onEdit,
  onStatus,
  task,
  timezone,
}: {
  dateFormat: 'long' | 'short' | 'iso'
  onDelete: () => void
  onEdit: () => void
  onStatus: (status: TaskStatus) => void
  task: NonNullable<ReturnType<typeof useStudyWorkspace>['data']>['tasks'][number]
  timezone: string
}) {
  const complete = isTaskComplete(task)
  const overdue = isTaskOverdue(task, new Date(), timezone)
  const nextStatus: TaskStatus = complete ? 'pending' : 'completed'
  return (
    <Card>
      <CardContent className="flex flex-wrap items-start gap-4">
        <button
          aria-label={complete ? `Reopen ${task.title}` : `Complete ${task.title}`}
          className={`mt-0.5 grid min-h-11 min-w-11 shrink-0 place-items-center rounded-full border transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-muted-teal motion-reduce:transition-none ${complete ? 'border-muted-teal bg-medical-sage text-clinical-navy' : 'border-ink/20 hover:border-muted-teal'}`}
          onClick={() => onStatus(nextStatus)}
          type="button"
        >
          {complete ? (
            <Check aria-hidden="true" className="size-4" />
          ) : (
            <Circle aria-hidden="true" className="size-4 text-transparent" />
          )}
        </button>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <h3
              className={`break-words font-semibold ${complete ? 'text-ink-muted line-through' : 'text-clinical-navy'}`}
            >
              {task.title}
            </h3>
            {overdue ? <StatusBadge tone="danger">Overdue</StatusBadge> : null}
            <StatusBadge tone={task.priority === 'high' ? 'warning' : 'neutral'}>
              {task.priority}
            </StatusBadge>
            <StatusBadge
              tone={
                complete
                  ? 'success'
                  : task.status === 'in_progress'
                    ? 'warning'
                    : 'neutral'
              }
            >
              {task.status.replace('_', ' ')}
            </StatusBadge>
          </div>
          {task.description ? (
            <p className="mt-2 text-sm leading-relaxed text-ink-muted">
              {task.description}
            </p>
          ) : null}
          <div className="mt-3 flex flex-wrap gap-3 text-xs text-ink-muted">
            <span className="inline-flex items-center gap-1">
              <CalendarDays className="size-3.5" />
              {formatTaskDue(task, dateFormat)}
            </span>
            {task.estimated_minutes ? (
              <span className="inline-flex items-center gap-1">
                <Clock3 className="size-3.5" />
                {task.estimated_minutes} min estimated
              </span>
            ) : null}
            {task.actual_minutes ? (
              <span>{task.actual_minutes} min recorded</span>
            ) : null}
          </div>
        </div>
        <div className="flex w-full flex-wrap justify-end gap-1 sm:w-auto">
          <Button aria-label={`Edit ${task.title}`} onClick={onEdit} variant="ghost">
            <Edit3 className="size-4" />
          </Button>
          <Button
            aria-label={`Delete ${task.title}`}
            onClick={onDelete}
            variant="ghost"
          >
            <Trash2 className="size-4" />
          </Button>
          <Button
            aria-label={`${complete ? 'Reopen' : 'Complete'} ${task.title}`}
            onClick={() => onStatus(nextStatus)}
            variant="secondary"
          >
            {complete ? (
              <ChevronDown className="size-4" />
            ) : (
              <Check className="size-4" />
            )}
          </Button>
        </div>
      </CardContent>
    </Card>
  )
}
