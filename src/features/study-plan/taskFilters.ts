import {
  isTaskComplete,
  isTaskOverdue,
  isTaskToday,
  taskSortValue,
} from '../../lib/date'
import type { StudyTask } from '../../lib/data/study'
import type { TaskPriority, TaskStatus } from '../../types/database'

export type TaskDateFilter = 'all' | 'today' | 'upcoming' | 'overdue'

export function filterAndSortTasks(
  tasks: StudyTask[],
  options: {
    date: TaskDateFilter
    now: Date
    priority: 'all' | TaskPriority
    status: 'all' | TaskStatus
    subjectId: string
    timezone: string
  },
) {
  return [...tasks]
    .filter((task) => {
      const dateMatch =
        options.date === 'all' ||
        (options.date === 'today' &&
          isTaskToday(task, options.now, options.timezone)) ||
        (options.date === 'overdue' &&
          isTaskOverdue(task, options.now, options.timezone)) ||
        (options.date === 'upcoming' &&
          Boolean(task.due_date) &&
          !isTaskComplete(task) &&
          !isTaskToday(task, options.now, options.timezone) &&
          !isTaskOverdue(task, options.now, options.timezone))
      const statusMatch = options.status === 'all' || task.status === options.status
      const priorityMatch =
        options.priority === 'all' || task.priority === options.priority
      const subjectMatch =
        options.subjectId === 'all' || task.subject_id === options.subjectId
      return dateMatch && statusMatch && priorityMatch && subjectMatch
    })
    .sort((a, b) => taskSortValue(a).localeCompare(taskSortValue(b)))
}
