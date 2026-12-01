import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { MemoryRouter } from 'react-router-dom'

import { CurriculumPage } from '../../src/features/curriculum/CurriculumPage'
import { StudyPlanPage } from '../../src/features/study-plan/StudyPlanPage'
import { createSubject } from '../../src/lib/data/study'

const testState = vi.hoisted(() => {
  const userId = '00000000-0000-4000-8000-000000000010'
  const anatomyId = '00000000-0000-4000-8000-000000000020'
  const physiologyId = '00000000-0000-4000-8000-000000000021'
  const plexusId = '00000000-0000-4000-8000-000000000030'
  const cardiacId = '00000000-0000-4000-8000-000000000031'
  const subject = {
    id: anatomyId,
    user_id: userId,
    name: 'Anatomy',
    description: 'Structures and relationships',
    color: 'sage' as const,
    position: 0,
    archived: false,
    exam_date: null,
    created_at: '2026-01-01T00:00:00.000Z',
    updated_at: '2026-01-01T00:00:00.000Z',
  }
  const secondSubject = {
    ...subject,
    id: physiologyId,
    name: 'Physiology',
    description: 'How the body works',
    position: 1,
  }
  const topic = {
    id: plexusId,
    user_id: userId,
    subject_id: anatomyId,
    title: 'Brachial plexus',
    position: 0,
    confidence: 0,
    revision_days: 7,
    archived: false,
    status: 'in_progress' as const,
    created_at: '2026-01-01T00:00:00.000Z',
    updated_at: '2026-01-01T00:00:00.000Z',
  }
  const secondTopic = {
    ...topic,
    id: cardiacId,
    subject_id: physiologyId,
    title: 'Cardiac cycle',
    status: 'not_started' as const,
  }
  const task = {
    id: '00000000-0000-4000-8000-000000000040',
    user_id: userId,
    subject_id: anatomyId,
    topic_id: plexusId,
    title: 'Existing saved task',
    description: '',
    due_date: '2026-01-20',
    due_time: null,
    completed: false,
    status: 'pending' as const,
    priority: 'medium' as const,
    estimated_minutes: null,
    actual_minutes: null,
    created_at: '2026-01-01T00:00:00.000Z',
    updated_at: '2026-01-01T00:00:00.000Z',
  }
  const baseData = {
    profile: { id: userId, display_name: '' },
    preferences: {
      timezone: 'UTC',
      date_format: 'long' as const,
      week_start: 1,
    },
    subjects: [subject, secondSubject],
    topics: [topic, secondTopic],
    tasks: [] as Array<typeof task>,
  }
  return {
    anatomyId,
    cardiacId,
    plexusId,
    physiologyId,
    baseData,
    task,
    workspace: {
      data: baseData,
      error: '',
      reload: vi.fn(),
      status: 'ready' as const,
    },
  }
})

vi.mock('../../src/hooks/useStudyWorkspace', () => ({
  useStudyWorkspace: () => testState.workspace,
}))

vi.mock('../../src/hooks/useNow', () => ({
  useNow: () => new Date('2026-01-15T12:00:00.000Z'),
}))

vi.mock('../../src/lib/data/study', () => ({
  archiveSubject: vi.fn(),
  createSubject: vi.fn(),
  createTask: vi.fn(),
  createTopic: vi.fn(),
  deleteSubject: vi.fn(),
  deleteTask: vi.fn(),
  deleteTopic: vi.fn(),
  reorderTopics: vi.fn(),
  updateSubject: vi.fn(),
  updateTask: vi.fn(),
  updateTaskStatus: vi.fn(),
  updateTopic: vi.fn(),
  workspaceOptions: {
    subjectColors: [
      { value: 'navy', label: 'Navy', className: 'bg-clinical-navy' },
      { value: 'sage', label: 'Sage', className: 'bg-medical-sage' },
    ],
    taskPriorities: [
      { value: 'low', label: 'Low' },
      { value: 'medium', label: 'Medium' },
      { value: 'high', label: 'High' },
    ],
    taskStatuses: [
      { value: 'pending', label: 'Pending' },
      { value: 'in_progress', label: 'In progress' },
      { value: 'completed', label: 'Completed' },
    ],
    topicStatuses: [
      { value: 'not_started', label: 'Not started' },
      { value: 'in_progress', label: 'In progress' },
      { value: 'completed', label: 'Completed' },
    ],
  },
}))

function renderAt(path: string, page: React.ReactNode) {
  return render(<MemoryRouter initialEntries={[path]}>{page}</MemoryRouter>)
}

function linkUrl(name: string) {
  const href = screen.getByRole('link', { name }).getAttribute('href')
  if (!href) throw new Error(`Expected a URL for ${name}.`)
  return new URL(href, 'http://medora.test')
}

describe('curriculum and planner context flows', () => {
  beforeEach(() => {
    testState.workspace.data = {
      ...testState.baseData,
      subjects: [...testState.baseData.subjects],
      topics: [...testState.baseData.topics],
      tasks: [],
    }
    testState.workspace.reload.mockReset()
    vi.mocked(createSubject).mockReset()
  })

  it('selects a curriculum deep link and carries topic context into the learning loop', () => {
    renderAt(
      `/app/curriculum?subjectId=${testState.physiologyId}&topicId=${testState.cardiacId}`,
      <CurriculumPage />,
    )

    expect(
      screen
        .getAllByRole('button', { name: /Physiology/ })
        .find((button) => button.getAttribute('aria-pressed') === 'true'),
    ).toBeInTheDocument()
    expect(screen.getByText('Selected topic')).toBeInTheDocument()
    expect(screen.getByText('Add a subject').closest('details')).not.toHaveAttribute(
      'open',
    )

    const tutor = linkUrl('Ask tutor')
    expect(tutor.pathname).toBe('/app/ai-tutor')
    expect(tutor.searchParams.get('operation')).toBe('chat')
    expect(tutor.searchParams.get('subjectId')).toBe(testState.physiologyId)
    expect(tutor.searchParams.get('topicId')).toBe(testState.cardiacId)

    for (const name of ['Make flashcards', 'Practice quiz']) {
      const url = linkUrl(name)
      expect(url.searchParams.get('intent')).toBe('create')
      expect(url.searchParams.get('generate')).toBe('1')
      expect(url.searchParams.get('subjectId')).toBe(testState.physiologyId)
      expect(url.searchParams.get('topicId')).toBe(testState.cardiacId)
    }

    const planner = linkUrl('Plan a task')
    expect(planner.pathname).toBe('/app/study-plan')
    expect(planner.searchParams.get('new')).toBe('1')
    expect(planner.searchParams.get('title')).toBe('Cardiac cycle')
    expect(planner.searchParams.get('subjectId')).toBe(testState.physiologyId)
    expect(planner.searchParams.get('topicId')).toBe(testState.cardiacId)
  })

  it('adds the first-year foundation starter set without duplicating existing subjects', async () => {
    const user = userEvent.setup()
    renderAt('/app/curriculum', <CurriculumPage />)
    await user.click(
      screen.getByRole('button', { name: 'Add first-year starter subjects' }),
    )
    await waitFor(() => expect(createSubject).toHaveBeenCalledTimes(5))
    expect(createSubject).not.toHaveBeenCalledWith(
      expect.objectContaining({ name: 'Anatomy' }),
    )
    expect(screen.getByRole('status')).toHaveTextContent(
      'Added 5 first-year foundation subjects',
    )
    expect(testState.workspace.reload).toHaveBeenCalled()
  })

  it('opens a planner deep link with its subject, topic, title, date filter, and draft-only AI action', () => {
    renderAt(
      `/app/study-plan?new=1&subjectId=${testState.anatomyId}&topicId=${testState.plexusId}&title=${encodeURIComponent('Review brachial plexus')}&date=upcoming`,
      <StudyPlanPage />,
    )

    expect(screen.getByRole('textbox', { name: 'Task title' })).toHaveValue(
      'Review brachial plexus',
    )
    expect(screen.getByRole('combobox', { name: 'Subject (optional)' })).toHaveValue(
      testState.anatomyId,
    )
    expect(screen.getByRole('combobox', { name: 'Topic (optional)' })).toHaveValue(
      testState.plexusId,
    )
    expect(screen.getByRole('combobox', { name: 'Date' })).toHaveValue('upcoming')

    const draft = linkUrl('Draft with AI')
    expect(draft.pathname).toBe('/app/ai-tutor')
    expect(draft.searchParams.get('operation')).toBe('revision_plan')
    expect(draft.searchParams.get('subjectId')).toBe(testState.anatomyId)
    expect(draft.searchParams.get('topicId')).toBe(testState.plexusId)
  })

  it('keeps an existing planner compact until the student opens the task form', async () => {
    const user = userEvent.setup()
    testState.workspace.data = {
      ...testState.workspace.data,
      tasks: [testState.task],
    }
    renderAt('/app/study-plan', <StudyPlanPage />)

    const taskDetails = screen.getByText('Open task form').closest('details')
    expect(taskDetails).not.toHaveAttribute('open')
    await user.click(screen.getByText('Open task form'))
    expect(taskDetails).toHaveAttribute('open')
    const advancedDetails = screen.getByText('More task details').closest('details')
    expect(advancedDetails).not.toHaveAttribute('open')
    await user.click(screen.getByText('More task details'))
    expect(advancedDetails).toHaveAttribute('open')
  })
})
