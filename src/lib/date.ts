import type { StudyTask } from './data/study'

export type LocalDateTimeParts = {
  date: string
  time: string
}

function part(parts: Intl.DateTimeFormatPart[], type: Intl.DateTimeFormatPartTypes) {
  return parts.find((item) => item.type === type)?.value ?? ''
}

export function localDateTimeParts(date: Date, timezone: string): LocalDateTimeParts {
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: timezone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(date)
  return {
    date: `${part(parts, 'year')}-${part(parts, 'month')}-${part(parts, 'day')}`,
    time: `${part(parts, 'hour')}:${part(parts, 'minute')}`,
  }
}

export function formatCurrentDate(
  date: Date,
  timezone: string,
  dateFormat: 'long' | 'short' | 'iso',
) {
  if (dateFormat === 'iso') return localDateTimeParts(date, timezone).date
  return new Intl.DateTimeFormat(undefined, {
    timeZone: timezone,
    dateStyle: dateFormat === 'short' ? 'medium' : 'full',
  }).format(date)
}

export function formatDateOnly(
  value: string | null,
  dateFormat: 'long' | 'short' | 'iso' = 'long',
) {
  if (!value) return 'No date'
  if (dateFormat === 'iso') return value
  const [year, month, day] = value.split('-').map(Number)
  // Date-only values are formatted in UTC so a user's timezone cannot shift the day.
  return new Intl.DateTimeFormat(undefined, {
    timeZone: 'UTC',
    dateStyle: dateFormat === 'short' ? 'medium' : 'long',
  }).format(new Date(Date.UTC(year, month - 1, day)))
}

export function isTaskComplete(task: Pick<StudyTask, 'status' | 'completed'>) {
  return task.status === 'completed' || task.completed
}

export function isTaskOverdue(
  task: Pick<StudyTask, 'due_date' | 'due_time' | 'status' | 'completed'>,
  now = new Date(),
  timezone = 'UTC',
) {
  if (!task.due_date || isTaskComplete(task)) return false
  const current = localDateTimeParts(now, timezone)
  const due = `${task.due_date}T${task.due_time?.slice(0, 5) ?? '23:59'}`
  return `${current.date}T${current.time}` > due
}

export function isTaskToday(
  task: Pick<StudyTask, 'due_date'>,
  now = new Date(),
  timezone = 'UTC',
) {
  return task.due_date === localDateTimeParts(now, timezone).date
}

export function compareTaskPriority(priority: StudyTask['priority']) {
  return { high: 0, medium: 1, low: 2 }[priority]
}

export function taskSortValue(
  task: Pick<StudyTask, 'due_date' | 'due_time' | 'priority' | 'status' | 'created_at'>,
) {
  return `${task.due_date ?? '9999-12-31'}T${task.due_time?.slice(0, 5) ?? '23:59'}:${compareTaskPriority(task.priority)}:${task.status === 'completed' ? '1' : '0'}:${task.created_at}`
}

export function formatTaskDue(
  task: Pick<StudyTask, 'due_date' | 'due_time'>,
  dateFormat: 'long' | 'short' | 'iso',
) {
  if (!task.due_date) return 'No deadline'
  return `${formatDateOnly(task.due_date, dateFormat)}${task.due_time ? ` · ${task.due_time.slice(0, 5)}` : ''}`
}

export function addDateOnly(value: string, amount: number) {
  const [year, month, day] = value.split('-').map(Number)
  const date = new Date(Date.UTC(year, month - 1, day + amount))
  return date.toISOString().slice(0, 10)
}

export function startOfWeek(value: string, weekStart: number) {
  const [year, month, day] = value.split('-').map(Number)
  const date = new Date(Date.UTC(year, month - 1, day))
  const dayOfWeek = date.getUTCDay()
  const offset = (dayOfWeek - weekStart + 7) % 7
  return addDateOnly(value, -offset)
}

export function weekDateKeys(now: Date, timezone: string, weekStart: number) {
  const current = localDateTimeParts(now, timezone).date
  const first = startOfWeek(current, weekStart)
  return Array.from({ length: 7 }, (_, index) => addDateOnly(first, index))
}
