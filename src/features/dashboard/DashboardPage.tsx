import {
  ArrowRight,
  BookOpen,
  Bone,
  CalendarClock,
  Search,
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
    data ? localDateTimeParts(now, timezone).date : null,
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
        to: '/app/curriculum',
        timestamp: item.updated_at,
      })),
      ...data.topics.map((item) => ({
        id: item.id,
        label: item.title,
        type: 'Topic',
        to: '/app/curriculum',
        timestamp: item.updated_at,
      })),
      ...data.tasks.map((item) => ({
        id: item.id,
        label: item.title,
        type: 'Task',
        to: '/app/study-plan',
        timestamp: item.updated_at,
      })),
    ]
      .sort((a, b) => b.timestamp.localeCompare(a.timestamp))
      .slice(0, 5)
  }, [data])
  const nextAction = overdueTasks[0] ?? todayTasks.find((task) => !isTaskComplete(task))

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
              <Plus aria-hidden="true" className="size-4" /> View study plan
            </Link>
            <Link className={buttonClassName('secondary')} to="/app/curriculum">
              <BookOpen aria-hidden="true" className="size-4" /> Open curriculum
            </Link>
            <Link className={buttonClassName('secondary')} to="/app/anatomy">
              <Bone aria-hidden="true" className="size-4" /> Explore 3D anatomy
            </Link>
            <Link
              className={buttonClassName('secondary')}
              to="/app/search?mode=research"
            >
              <Search aria-hidden="true" className="size-4" /> Find research
            </Link>
          </div>

          {data.subjects.length === 0 && data.tasks.length === 0 ? (
            <NoRecords
              action={
                <Link className={buttonClassName('secondary')} to="/app/curriculum">
                  Set up your first subject <ArrowRight className="size-4" />
                </Link>
              }
              description="Your ChuvSU General Medicine subject catalogue, Year 1 foundation topics, revision cards and quizzes are prepared automatically. Choose a subject to begin."
              title="Your MBBS workspace is ready"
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
                  value={String(taskMetrics.upcoming.length)}
                  detail="next scheduled tasks"
                />
                <MetricCard
                  icon={BookOpen}
                  label="Active subjects"
                  value={String(
                    data.subjects.filter((subject) => !subject.archived).length,
                  )}
                  detail="preloaded Year 1 map"
                />
              </div>

              <Card className="mt-6 overflow-hidden border-clinical-navy/10 bg-clinical-navy text-white">
                <CardContent className="flex flex-col gap-5 p-5 sm:flex-row sm:items-center sm:justify-between sm:p-6">
                  <div className="min-w-0">
                    <p className="text-xs font-semibold uppercase tracking-[0.16em] text-soft-teal">
                      Next best step
                    </p>
                    <h2 className="mt-2 text-xl font-semibold">
                      {nextAction
                        ? nextAction.title
                        : revisionInsights.data?.due
                          ? 'Complete today’s flashcard review'
                          : 'Choose one topic to study next'}
                    </h2>
                    <p className="mt-2 max-w-2xl text-sm leading-relaxed text-white/75">
                      {nextAction
                        ? nextAction.due_date
                          ? formatTaskDue(nextAction, dateFormat)
                          : 'A saved task waiting in your study plan.'
                        : revisionInsights.data?.due
                          ? `${revisionInsights.data.due} card${revisionInsights.data.due === 1 ? '' : 's'} are due for review.`
                          : 'Keep the next action small and specific. Your progress is based on saved study data.'}
                    </p>
                  </div>
                  <Link
                    className={buttonClassName(
                      'secondary',
                      'shrink-0 self-start sm:self-auto',
                    )}
                    to={
                      nextAction
                        ? '/app/study-plan'
                        : revisionInsights.data?.due
                          ? '/app/flashcards/review'
                          : '/app/curriculum'
                    }
                  >
                    {nextAction
                      ? 'Open study plan'
                      : revisionInsights.data?.due
                        ? 'Review cards'
                        : 'Open curriculum'}
                    <ArrowRight aria-hidden="true" className="size-4" />
                  </Link>
                </CardContent>
              </Card>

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
                        {taskMetrics.upcoming.length > upcomingTasks.length ? (
                          <Link
                            className="inline-flex pt-2 text-sm font-semibold text-muted-teal underline"
                            to="/app/study-plan"
                          >
                            View all {taskMetrics.upcoming.length} upcoming tasks
                          </Link>
                        ) : null}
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
                  {revisionInsights.loading ? (
                    <NoInlineState text="Loading saved revision activity…" />
                  ) : revisionInsights.data ? (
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

              <div className="mt-6 grid items-start gap-6 lg:grid-cols-2">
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
                            <Link
                              className="min-w-0 truncate font-medium text-clinical-navy underline-offset-4 hover:underline"
                              to={item.to}
                            >
                              {item.label}
                            </Link>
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
    <div className="flex min-w-0 items-start gap-3 rounded-xl border border-border p-3">
      <span
        aria-label={complete ? 'Completed' : 'Not completed'}
        role="img"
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
