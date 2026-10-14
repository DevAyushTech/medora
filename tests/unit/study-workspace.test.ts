import {
  formatDateOnly,
  isTaskOverdue,
  isTaskToday,
  weekDateKeys,
} from '../../src/lib/date'
import {
  getSubjectProgress,
  getTaskMetrics,
} from '../../src/features/dashboard/metrics'
import { filterAndSortTasks } from '../../src/features/study-plan/taskFilters'
import {
  subjectInputSchema,
  taskInputSchema,
  topicInputSchema,
} from '../../src/lib/data/study'
import type { StudyTask, Subject, Topic } from '../../src/lib/data/study'

const now = new Date('2026-01-15T12:00:00.000Z')

function task(overrides: Partial<StudyTask> = {}): StudyTask {
  return {
    id: '00000000-0000-4000-8000-000000000001',
    user_id: '00000000-0000-4000-8000-000000000010',
    subject_id: null,
    topic_id: null,
    title: 'Review notes',
    description: '',
    due_date: null,
    due_time: null,
    completed: false,
    status: 'pending',
    priority: 'medium',
    estimated_minutes: null,
    actual_minutes: null,
    created_at: '2026-01-01T00:00:00.000Z',
    updated_at: '2026-01-01T00:00:00.000Z',
    ...overrides,
  }
}

function subject(overrides: Partial<Subject> = {}): Subject {
  return {
    id: '00000000-0000-4000-8000-000000000020',
    user_id: '00000000-0000-4000-8000-000000000010',
    name: 'Anatomy',
    description: '',
    color: 'sage',
    position: 0,
    archived: false,
    exam_date: null,
    created_at: '2026-01-01T00:00:00.000Z',
    updated_at: '2026-01-01T00:00:00.000Z',
    ...overrides,
  }
}

function topic(overrides: Partial<Topic> = {}): Topic {
  return {
    id: '00000000-0000-4000-8000-000000000030',
    user_id: '00000000-0000-4000-8000-000000000010',
    subject_id: '00000000-0000-4000-8000-000000000020',
    title: 'Upper limb',
    position: 0,
    confidence: 0,
    revision_days: 7,
    archived: false,
    status: 'not_started',
    created_at: '2026-01-01T00:00:00.000Z',
    updated_at: '2026-01-01T00:00:00.000Z',
    ...overrides,
  }
}

describe('study workspace calculations', () => {
  it('keeps date-only deadlines stable and handles completed overdue tasks', () => {
    expect(formatDateOnly('2026-01-15', 'iso')).toBe('2026-01-15')
    expect(isTaskToday(task({ due_date: '2026-01-15' }), now, 'Europe/Moscow')).toBe(
      true,
    )
    expect(isTaskOverdue(task({ due_date: '2026-01-14' }), now, 'Europe/Moscow')).toBe(
      true,
    )
    expect(
      isTaskOverdue(
        task({ due_date: '2026-01-14', status: 'completed', completed: true }),
        now,
        'Europe/Moscow',
      ),
    ).toBe(false)
    expect(isTaskOverdue(task({ due_date: '2026-01-15' }), now, 'Europe/Moscow')).toBe(
      false,
    )
  })

  it('calculates dashboard totals and subject completion from records only', () => {
    const tasks = [
      task({
        id: '00000000-0000-4000-8000-000000000101',
        due_date: '2026-01-15',
        status: 'completed',
        completed: true,
      }),
      task({ id: '00000000-0000-4000-8000-000000000102', due_date: '2026-01-15' }),
      task({ id: '00000000-0000-4000-8000-000000000103', due_date: '2026-01-14' }),
      task({ id: '00000000-0000-4000-8000-000000000104', due_date: '2026-01-20' }),
    ]
    const metrics = getTaskMetrics(tasks, now, 'Europe/Moscow')
    expect(metrics.today).toHaveLength(2)
    expect(metrics.overdue).toHaveLength(1)
    expect(metrics.upcoming).toHaveLength(1)

    const progress = getSubjectProgress(
      [subject()],
      [
        topic({ status: 'completed' }),
        topic({ id: '00000000-0000-4000-8000-000000000031', status: 'in_progress' }),
      ],
    )
    expect(progress[0]).toMatchObject({ completed: 1, total: 2, percentage: 50 })
  })

  it('supports week-start settings and task filters', () => {
    expect(weekDateKeys(now, 'Europe/Moscow', 1)[0]).toBe('2026-01-12')
    const tasks = [
      task({ id: '00000000-0000-4000-8000-000000000201', due_date: '2026-01-14' }),
      task({
        id: '00000000-0000-4000-8000-000000000202',
        due_date: '2026-01-18',
        status: 'completed',
        completed: true,
      }),
    ]
    expect(
      filterAndSortTasks(tasks, {
        date: 'overdue',
        now,
        priority: 'all',
        status: 'all',
        subjectId: 'all',
        timezone: 'Europe/Moscow',
      }),
    ).toHaveLength(1)
    expect(
      filterAndSortTasks(tasks, {
        date: 'all',
        now,
        priority: 'all',
        status: 'completed',
        subjectId: 'all',
        timezone: 'Europe/Moscow',
      }),
    ).toHaveLength(1)
    expect(
      filterAndSortTasks(
        [
          task({ id: '00000000-0000-4000-8000-000000000203', priority: 'high' }),
          task({ id: '00000000-0000-4000-8000-000000000204', priority: 'low' }),
        ],
        {
          date: 'all',
          now,
          priority: 'high',
          status: 'all',
          subjectId: 'all',
          timezone: 'Europe/Moscow',
        },
      ),
    ).toHaveLength(1)
  })

  it('validates subject, topic and task inputs before a database request', () => {
    expect(
      subjectInputSchema.safeParse({
        name: '',
        description: '',
        color: 'sage',
        position: 0,
      }).success,
    ).toBe(false)
    expect(
      topicInputSchema.safeParse({
        subjectId: 'not-a-uuid',
        title: 'Topic',
        status: 'completed',
        position: 0,
      }).success,
    ).toBe(false)
    expect(
      taskInputSchema.safeParse({
        title: 'Read',
        description: '',
        subjectId: null,
        topicId: null,
        dueDate: '2026-01-15',
        dueTime: '25:90',
        priority: 'medium',
        status: 'pending',
        estimatedMinutes: null,
        actualMinutes: null,
      }).success,
    ).toBe(false)
    expect(
      taskInputSchema.safeParse({
        title: 'Read',
        description: '',
        subjectId: null,
        topicId: null,
        dueDate: null,
        dueTime: null,
        priority: 'high',
        status: 'in_progress',
        estimatedMinutes: 30,
        actualMinutes: null,
      }).success,
    ).toBe(true)
  })
})
