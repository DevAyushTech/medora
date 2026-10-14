import { isTaskComplete, isTaskOverdue, isTaskToday } from '../../lib/date'
import type { StudyTask, Subject, Topic } from '../../lib/data/study'

export function getTaskMetrics(tasks: StudyTask[], now: Date, timezone: string) {
  const today = tasks.filter((task) => isTaskToday(task, now, timezone))
  const overdue = tasks.filter((task) => isTaskOverdue(task, now, timezone))
  const upcoming = tasks.filter(
    (task) =>
      !isTaskComplete(task) &&
      Boolean(task.due_date) &&
      !isTaskToday(task, now, timezone) &&
      !isTaskOverdue(task, now, timezone),
  )
  return { today, overdue, upcoming }
}

export function getSubjectProgress(subjects: Subject[], topics: Topic[]) {
  return subjects
    .filter((subject) => !subject.archived)
    .map((subject) => {
      const subjectTopics = topics.filter(
        (topic) => topic.subject_id === subject.id && !topic.archived,
      )
      const completed = subjectTopics.filter(
        (topic) => topic.status === 'completed',
      ).length
      return {
        subject,
        total: subjectTopics.length,
        completed,
        percentage: subjectTopics.length
          ? Math.round((completed / subjectTopics.length) * 100)
          : 0,
      }
    })
}
