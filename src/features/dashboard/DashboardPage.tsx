import {
  ArrowRight,
  BookOpen,
  CalendarClock,
  CheckCircle2,
  CircleAlert,
  ListChecks,
  Plus,
} from 'lucide-react'
import { Link } from 'react-router-dom'
import { useMemo } from 'react'

import { Card, CardContent, CardHeader } from '../../components/ui/Card'
import { DataState, NoRecords } from '../../components/ui/DataState'
import { PageHeading } from '../../components/ui/PageHeading'
import { StatusBadge } from '../../components/ui/StatusBadge'
import { buttonClassName } from '../../components/ui/buttonStyles'
import { useStudyWorkspace } from '../../hooks/useStudyWorkspace'
import { useNow } from '../../hooks/useNow'
import type { StudyTask } from '../../lib/data/study'
import {
  formatCurrentDate,
  formatTaskDue,
  isTaskComplete,
  localDateTimeParts,
} from '../../lib/date'
import { getSubjectProgress, getTaskMetrics } from './metrics'
import { useRevisionInsights } from '../../hooks/useRevisionInsights'

export function DashboardPage() {
  const workspace = useStudyWorkspace()
  const data = workspace.data
  const timezone = data?.preferences.timezone ?? 'UTC'
  const dateFormat = data?.preferences.date_format ?? 'long'
  const now = useNow()
  const revisionInsights = useRevisionInsights(
    data ? localDateTimeParts(now, timezone).date : '1970-01-01',
  )

  const taskMetrics = useMemo(
    () => getTaskMetrics(data?.tasks ?? [], now, timezone),
    [data?.tasks, now, timezone],
  )
  const subjectProgress = useMemo(
    () => getSubjectProgress(data?.subjects ?? [], data?.topics ?? []),
    [data?.subjects, data?.topics],
  )
  const todayTasks = taskMetrics.today
  const overdueTasks = taskMetrics.overdue
  const upcomingTasks = taskMetrics.upcoming.slice(0, 4)
  const recentItems = useMemo(() => {
    if (!data) return []
    return [
      ...data.subjects.map((item) => ({
        id: item.id,
        label: item.name,
        type: 'Subject',
        timestamp: item.updated_at,
      })),
      ...data.topics.map((item) => ({
        id: item.id,
        label: item.title,
        type: 'Topic',
        timestamp: item.updated_at,
      })),
      ...data.tasks.map((item) => ({
        id: item.id,
        label: item.title,
        type: 'Task',
        timestamp: item.updated_at,
      })),
    ]
      .sort((a, b) => b.timestamp.localeCompare(a.timestamp))
      .slice(0, 5)
  }, [data])

  return (
    <DataState
      error={workspace.error}
      loading={workspace.status === 'loading'}
      onRetry={() => void workspace.reload()}
    >
      {data ? (
        <>
          <PageHeading
            description={formatCurrentDate(now, timezone, dateFormat)}
            eyebrow="Medical HQ"
            title={`Good to see you${data.profile.display_name ? `, ${data.profile.display_name.split(' ')[0]}` : ''}.`}
          />

          <div className="mb-6 flex flex-wrap gap-3">
            <Link className={buttonClassName('primary')} to="/app/study-plan">
              <Plus aria-hidden="true" className="size-4" /> Add a task
            </Link>
            <Link className={buttonClassName('secondary')} to="/app/curriculum">
              <BookOpen aria-hidden="true" className="size-4" /> Add a subject
            </Link>
          </div>

          {data.subjects.length === 0 && data.tasks.length === 0 ? (
            <NoRecords
              action={
                <Link className={buttonClassName('secondary')} to="/app/curriculum">
                  Set up your first subject <ArrowRight className="size-4" />
                </Link>
              }
              description="Start with the subjects you are actually studying. MEDORA will calculate your overview from the records you add."
              title="Your study space is ready"
            />
          ) : (
            <>
              <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
                <MetricCard
                  icon={ListChecks}
                  label="Today's tasks"
                  value={`${todayTasks.filter(isTaskComplete).length}/${todayTasks.length}`}
                  detail={
                    todayTasks.length ? 'completed by status' : 'nothing scheduled'
                  }
                />
                <MetricCard
                  icon={CircleAlert}
                  label="Overdue"
                  value={String(overdueTasks.length)}
                  detail={overdueTasks.length ? 'needs attention' : 'you are clear'}
                  tone={overdueTasks.length ? 'danger' : 'normal'}
                />
                <MetricCard
                  icon={CalendarClock}
                  label="Upcoming"
                  value={String(upcomingTasks.length)}
                  detail="next scheduled tasks"
                />
                <MetricCard
                  icon={BookOpen}
                  label="Active subjects"
                  value={String(
                    data.subjects.filter((subject) => !subject.archived).length,
                  )}
                  detail="custom curriculum"
                />
              </div>

              <div className="mt-6 grid gap-6 xl:grid-cols-[minmax(0,1.4fr)_minmax(18rem,0.8fr)]">
                <Card>
                  <CardHeader className="flex flex-row items-start justify-between gap-4">
                    <div>
                      <h2 className="text-lg font-semibold text-clinical-navy">
                        Today's study
                      </h2>
                      <p className="mt-1 text-sm text-ink/60">
                        A small, honest view of what is scheduled today.
                      </p>
                    </div>
                    <Link
                      className="text-sm font-semibold text-muted-teal underline"
                      to="/app/study-plan"
                    >
                      Open planner
                    </Link>
                  </CardHeader>
                  <CardContent>
                    {todayTasks.length ? (
                      <div className="space-y-3">
                        {todayTasks.map((task) => (
                          <TaskRow key={task.id} task={task} dateFormat={dateFormat} />
                        ))}
                      </div>
                    ) : (
                      <NoInlineState text="No tasks are scheduled for today." />
                    )}
                  </CardContent>
                </Card>

                <Card>
                  <CardHeader>
                    <h2 className="text-lg font-semibold text-clinical-navy">
                      Upcoming deadlines
                    </h2>
                    <p className="mt-1 text-sm text-ink/60">
                      Only tasks with a saved due date appear here.
                    </p>
                  </CardHeader>
                  <CardContent>
                    {upcomingTasks.length ? (
                      <div className="space-y-3">
                        {upcomingTasks.map((task) => (
                          <TaskRow key={task.id} task={task} dateFormat={dateFormat} />
                        ))}
                      </div>
                    ) : (
                      <NoInlineState text="No upcoming deadlines yet." />
                    )}
                  </CardContent>
                </Card>
              </div>

              <Card className="mt-6">
                <CardHeader className="flex flex-row items-start justify-between gap-4">
                  <div>
                    <h2 className="text-lg font-semibold text-clinical-navy">
                      Revision desk
                    </h2>
                    <p className="mt-1 text-sm text-ink/60">
                      Counts from persisted flashcards, reviews, and quiz attempts.
                    </p>
                  </div>
                  <Link
                    className="text-sm font-semibold text-muted-teal underline"
                    to="/app/flashcards/review"
                  >
                    Open review
                  </Link>
                </CardHeader>
                <CardContent>
                  {revisionInsights.data ? (
                    <div className="grid gap-3 sm:grid-cols-4">
                      <Insight value={revisionInsights.data.due} label="Cards due" />
                      <Insight value={revisionInsights.data.fresh} label="New cards" />
                      <Insight
                        value={revisionInsights.data.reviewsToday}
                        label="Reviews today"
                      />
                      <Insight
                        value={revisionInsights.data.quizAttempts}
                        label="Quiz attempts"
                      />
                    </div>
                  ) : (
                    <NoInlineState
                      text={
                        revisionInsights.error ||
                        'Revision insights will appear after the first cards and attempts are saved.'
                      }
                    />
                  )}
                </CardContent>
              </Card>

              <div className="mt-6 grid gap-6 lg:grid-cols-2">
                <Card>
                  <CardHeader>
                    <h2 className="text-lg font-semibold text-clinical-navy">
                      Subject progress
                    </h2>
                    <p className="mt-1 text-sm text-ink/60">
                      Topic states, not guessed study hours.
                    </p>
                  </CardHeader>
                  <CardContent className="space-y-5">
                    {subjectProgress.length ? (
                      subjectProgress.map(
                        ({ completed, percentage, subject, total }) => (
                          <div key={subject.id}>
                            <div className="flex items-center justify-between gap-3">
                              <span className="font-medium text-clinical-navy">
                                {subject.name}
                              </span>
                              <span className="text-sm text-ink/55">
                                {total
                                  ? `${percentage}% · ${completed}/${total}`
                                  : 'No topics'}
                              </span>
                            </div>
                            <div className="mt-2 h-2 overflow-hidden rounded-full bg-ink/10">
                              <div
                                className="h-full rounded-full bg-muted-teal transition-[width] motion-reduce:transition-none"
                                style={{ width: `${percentage}%` }}
                              />
                            </div>
                          </div>
                        ),
                      )
                    ) : (
                      <NoInlineState text="Add a subject to see progress here." />
                    )}
                  </CardContent>
                </Card>

                <Card>
                  <CardHeader>
                    <h2 className="text-lg font-semibold text-clinical-navy">
                      Recently updated
                    </h2>
                    <p className="mt-1 text-sm text-ink/60">
                      Your latest workspace changes.
                    </p>
                  </CardHeader>
                  <CardContent>
                    {recentItems.length ? (
                      <ul className="divide-y divide-ink/10">
                        {recentItems.map((item) => (
                          <li
                            className="flex items-center justify-between gap-4 py-3 first:pt-0 last:pb-0"
                            key={`${item.type}-${item.id}`}
                          >
                            <span className="min-w-0 truncate font-medium text-clinical-navy">
                              {item.label}
                            </span>
                            <StatusBadge>{item.type}</StatusBadge>
                          </li>
                        ))}
                      </ul>
                    ) : (
                      <NoInlineState text="Updated subjects, topics, and tasks will appear here." />
                    )}
                  </CardContent>
                </Card>
              </div>
            </>
          )}
        </>
      ) : null}
    </DataState>
  )
}

function MetricCard({
  detail,
  icon: Icon,
  label,
  tone = 'normal',
  value,
}: {
  detail: string
  icon: typeof ListChecks
  label: string
  tone?: 'normal' | 'danger'
  value: string
}) {
  return (
    <Card>
      <CardContent>
        <div className="flex items-start justify-between gap-3">
          <span className="grid size-10 place-items-center rounded-xl bg-medical-sage text-clinical-navy">
            <Icon aria-hidden="true" className="size-5" />
          </span>
          {tone === 'danger' && <StatusBadge tone="danger">Review</StatusBadge>}
        </div>
        <p className="mt-5 text-sm text-ink/60">{label}</p>
        <p className="mt-1 text-3xl font-semibold tracking-tight text-clinical-navy">
          {value}
        </p>
        <p className="mt-1 text-xs text-ink/50">{detail}</p>
      </CardContent>
    </Card>
  )
}

function TaskRow({
  dateFormat,
  task,
}: {
  dateFormat: 'long' | 'short' | 'iso'
  task: DashboardTask
}) {
  const complete = isTaskComplete(task)
  return (
    <div className="flex items-start gap-3 rounded-xl border border-ink/10 p-3">
      <span
        className={`mt-0.5 grid size-5 shrink-0 place-items-center rounded-full border ${complete ? 'border-muted-teal bg-medical-sage text-clinical-navy' : 'border-ink/20'}`}
      >
        {complete ? <CheckCircle2 aria-hidden="true" className="size-4" /> : null}
      </span>
      <div className="min-w-0">
        <p
          className={`truncate text-sm font-medium ${complete ? 'text-ink/50 line-through' : 'text-clinical-navy'}`}
        >
          {task.title}
        </p>
        <p className="mt-1 text-xs text-ink/55">{formatTaskDue(task, dateFormat)}</p>
      </div>
    </div>
  )
}

type DashboardTask = StudyTask

function NoInlineState({ text }: { text: string }) {
  return (
    <p className="rounded-xl bg-warm-ivory px-4 py-5 text-sm text-ink/60">{text}</p>
  )
}

function Insight({ label, value }: { label: string; value: number }) {
  return (
    <div className="rounded-xl bg-warm-ivory p-4">
      <p className="text-2xl font-semibold text-clinical-navy">{value}</p>
      <p className="mt-1 text-xs text-ink/55">{label}</p>
    </div>
  )
}
