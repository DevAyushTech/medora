import { z } from 'zod'

import type {
  Database,
  SubjectColor,
  TaskPriority,
  TaskStatus,
  TopicStatus,
} from '../../types/database'
import { supabase } from '../supabase/client'
import { StudyDataError } from '../errors'
export { StudyDataError } from '../errors'

export type Profile = Database['public']['Tables']['profiles']['Row']
export type UserPreferences = Database['public']['Tables']['user_preferences']['Row']
export type Subject = Database['public']['Tables']['subjects']['Row']
export type Topic = Database['public']['Tables']['topics']['Row']
export type StudyTask = Database['public']['Tables']['study_tasks']['Row']

export type WorkspaceData = {
  profile: Profile
  preferences: UserPreferences
  subjects: Subject[]
  topics: Topic[]
  tasks: StudyTask[]
}

const uuid = z.string().uuid()
const dateOnly = z.iso
  .date('Use a valid calendar date.')
  .refine(
    (date) => date >= '1900-01-01' && date <= '9999-12-31',
    'Use a date from 1900 onwards.',
  )
const timeOnly = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, 'Use a valid time.')

export const subjectInputSchema = z.object({
  name: z.string().trim().min(1, 'Enter a subject name.').max(160),
  description: z.string().trim().max(1000),
  color: z.enum(['navy', 'sage', 'teal', 'sand', 'plum']),
  position: z.number().int().min(0).max(10000),
})

export const topicInputSchema = z.object({
  subjectId: uuid,
  title: z.string().trim().min(1, 'Enter a topic title.').max(200),
  status: z.enum(['not_started', 'in_progress', 'completed']),
  position: z.number().int().min(0).max(10000),
})

export const taskInputSchema = z
  .object({
    title: z.string().trim().min(1, 'Enter a task title.').max(240),
    description: z.string().trim().max(2000),
    subjectId: uuid.nullable(),
    topicId: uuid.nullable(),
    dueDate: dateOnly.nullable(),
    dueTime: timeOnly.nullable(),
    priority: z.enum(['low', 'medium', 'high']),
    status: z.enum(['pending', 'in_progress', 'completed']),
    estimatedMinutes: z.number().int().min(1).max(1440).nullable(),
    actualMinutes: z.number().int().min(1).max(1440).nullable(),
  })
  .refine((value) => !value.topicId || Boolean(value.subjectId), {
    path: ['subjectId'],
    message: 'Choose a subject for this topic.',
  })
  .refine((value) => !value.dueTime || Boolean(value.dueDate), {
    path: ['dueDate'],
    message: 'Choose a date before setting a due time.',
  })

const preferencesInput = z.object({
  timezone: z
    .string()
    .trim()
    .min(1)
    .max(80)
    .refine((value) => {
      try {
        new Intl.DateTimeFormat('en', { timeZone: value })
        return true
      } catch {
        return false
      }
    }, 'Select a supported timezone.'),
  dateFormat: z.enum(['long', 'short', 'iso']),
  weekStart: z.number().int().min(0).max(6),
})

function requireClient() {
  if (!supabase) throw new StudyDataError('MEDORA is not configured for data access.')
  return supabase
}

async function currentUserId() {
  const { data, error } = await requireClient().auth.getUser()
  if (error || !data.user) {
    throw new StudyDataError('A verified session is required for this action.')
  }
  return data.user.id
}

// Cursor pagination avoids the provider's default row cap silently corrupting totals.
export async function collectPages<T extends { id: string }>(
  page: (after: string | null) => PromiseLike<{ data: T[] | null; error: unknown }>,
): Promise<T[]> {
  const rows: T[] = []
  let after: string | null = null
  for (;;) {
    const result = await page(after)
    if (result.error || !result.data)
      throw new StudyDataError(
        'Study records could not be loaded. Check your connection and try again.',
      )
    rows.push(...result.data)
    if (result.data.length < 250) return rows
    if (rows.length >= 20000)
      throw new StudyDataError(
        'This workspace exceeds the current 20,000-record loading limit. No partial totals are displayed.',
      )
    after = result.data[result.data.length - 1].id
  }
}

export async function loadWorkspace(signal?: AbortSignal): Promise<WorkspaceData> {
  const client = requireClient()
  const requestSignal = signal ?? new AbortController().signal
  function pages<T extends 'subjects' | 'topics' | 'study_tasks'>(table: T) {
    return collectPages<Database['public']['Tables'][T]['Row']>((after) => {
      let query = client
        .from(table)
        .select('*')
        .order('id')
        .limit(250)
        .abortSignal(requestSignal)
      if (after) query = query.gt('id', after)
      return query as unknown as PromiseLike<{
        data: Database['public']['Tables'][T]['Row'][] | null
        error: unknown
      }>
    })
  }
  const [profileResult, preferencesResult, subjects, topics, tasks] = await Promise.all(
    [
      client.from('profiles').select('*').abortSignal(requestSignal).single(),
      client.from('user_preferences').select('*').abortSignal(requestSignal).single(),
      pages('subjects'),
      pages('topics'),
      pages('study_tasks'),
    ],
  )

  if (profileResult.error || !profileResult.data) {
    throw new StudyDataError('Your profile could not be loaded. Try again shortly.')
  }
  if (preferencesResult.error || !preferencesResult.data) {
    throw new StudyDataError('Your preferences could not be loaded. Try again shortly.')
  }
  if (
    !preferencesInput.safeParse({
      timezone: preferencesResult.data.timezone,
      dateFormat: preferencesResult.data.date_format,
      weekStart: preferencesResult.data.week_start,
    }).success
  )
    throw new StudyDataError(
      'Preferences are invalid or the Stage 4 migration is missing. Apply the migrations and retry.',
    )
  return {
    profile: profileResult.data,
    preferences: preferencesResult.data,
    subjects: subjects.sort(
      (a, b) => a.position - b.position || a.id.localeCompare(b.id),
    ),
    topics: topics.sort((a, b) => a.position - b.position || a.id.localeCompare(b.id)),
    tasks,
  }
}

export async function createSubject(input: unknown) {
  const value = subjectInputSchema.parse(input)
  const userId = await currentUserId()
  const { data, error } = await requireClient()
    .from('subjects')
    .insert({
      user_id: userId,
      name: value.name,
      description: value.description,
      color: value.color,
      position: value.position,
    })
    .select('*')
    .single()
  if (error || !data) throw new StudyDataError('Subject could not be created.')
  return data
}

export async function updateSubject(id: string, input: unknown) {
  const value = subjectInputSchema.parse(input)
  const { data, error } = await requireClient()
    .from('subjects')
    .update({
      name: value.name,
      description: value.description,
      color: value.color,
      position: value.position,
    })
    .eq('id', uuid.parse(id))
    .select('*')
    .single()
  if (error || !data) throw new StudyDataError('Subject could not be updated.')
  return data
}

export async function archiveSubject(id: string, archived: boolean) {
  const { data, error } = await requireClient()
    .from('subjects')
    .update({ archived })
    .eq('id', uuid.parse(id))
    .select('id')
    .single()
  if (error || !data)
    throw new StudyDataError(
      'Subject archive state could not be updated. Reload and retry.',
    )
}

export async function deleteSubject(id: string) {
  const { data, error } = await requireClient()
    .from('subjects')
    .delete()
    .eq('id', uuid.parse(id))
    .select('id')
    .single()
  if (error || !data)
    throw new StudyDataError('Subject could not be deleted. Reload and retry.')
}

export async function createTopic(input: unknown) {
  const value = topicInputSchema.parse(input)
  const userId = await currentUserId()
  const { data, error } = await requireClient()
    .from('topics')
    .insert({
      user_id: userId,
      subject_id: value.subjectId,
      title: value.title,
      status: value.status,
      position: value.position,
    })
    .select('*')
    .single()
  if (error || !data) throw new StudyDataError('Topic could not be created.')
  return data
}

export async function updateTopic(id: string, input: unknown) {
  const value = topicInputSchema.parse(input)
  const { data, error } = await requireClient()
    .from('topics')
    .update({ title: value.title, status: value.status, position: value.position })
    .eq('id', uuid.parse(id))
    .eq('subject_id', value.subjectId)
    .select('*')
    .single()
  if (error || !data) throw new StudyDataError('Topic could not be updated.')
  return data
}

export async function deleteTopic(id: string) {
  const { data, error } = await requireClient()
    .from('topics')
    .delete()
    .eq('id', uuid.parse(id))
    .select('id')
    .single()
  if (error || !data)
    throw new StudyDataError('Topic could not be deleted. Reload and retry.')
}

export async function reorderTopics(subjectId: string, ids: string[]) {
  const { error } = await requireClient().rpc('reorder_topics', {
    target_subject: uuid.parse(subjectId),
    ordered_ids: z.array(uuid).parse(ids),
  })
  if (error)
    throw new StudyDataError(
      'Topic order could not be saved. Reload the list and try again.',
    )
}

export async function createTask(input: unknown) {
  const value = taskInputSchema.parse(input)
  const userId = await currentUserId()
  const { data, error } = await requireClient()
    .from('study_tasks')
    .insert({
      user_id: userId,
      title: value.title,
      description: value.description,
      subject_id: value.subjectId,
      topic_id: value.topicId,
      due_date: value.dueDate,
      due_time: value.dueTime,
      priority: value.priority,
      status: value.status,
      completed: value.status === 'completed',
      estimated_minutes: value.estimatedMinutes,
      actual_minutes: value.actualMinutes,
    })
    .select('*')
    .single()
  if (error || !data) throw new StudyDataError('Task could not be created.')
  return data
}

export async function updateTask(id: string, input: unknown) {
  const value = taskInputSchema.parse(input)
  const { data, error } = await requireClient()
    .from('study_tasks')
    .update({
      title: value.title,
      description: value.description,
      subject_id: value.subjectId,
      topic_id: value.topicId,
      due_date: value.dueDate,
      due_time: value.dueTime,
      priority: value.priority,
      status: value.status,
      completed: value.status === 'completed',
      estimated_minutes: value.estimatedMinutes,
      actual_minutes: value.actualMinutes,
    })
    .eq('id', uuid.parse(id))
    .select('*')
    .single()
  if (error || !data) throw new StudyDataError('Task could not be updated.')
  return data
}

export async function updateTaskStatus(id: string, status: TaskStatus) {
  const checkedStatus = z.enum(['pending', 'in_progress', 'completed']).parse(status)
  const { data, error } = await requireClient()
    .from('study_tasks')
    .update({ status: checkedStatus, completed: checkedStatus === 'completed' })
    .eq('id', uuid.parse(id))
    .select('id')
    .single()
  if (error || !data)
    throw new StudyDataError('Task status could not be updated. Reload and retry.')
}

export async function deleteTask(id: string) {
  const { data, error } = await requireClient()
    .from('study_tasks')
    .delete()
    .eq('id', uuid.parse(id))
    .select('id')
    .single()
  if (error || !data)
    throw new StudyDataError('Task could not be deleted. Reload and retry.')
}

export async function savePreferences(displayName: string, input: unknown) {
  const name = z.string().trim().max(120).parse(displayName)
  const value = preferencesInput.parse(input)
  const { error } = await requireClient().rpc('save_workspace_preferences', {
    new_display_name: name,
    new_timezone: value.timezone,
    new_date_format: value.dateFormat,
    new_week_start: value.weekStart,
  })
  if (error)
    throw new StudyDataError(
      'Your preferences could not be saved. Check your connection and try again.',
    )
}

export const workspaceOptions: {
  subjectColors: Array<{ value: SubjectColor; label: string; className: string }>
  taskPriorities: Array<{ value: TaskPriority; label: string }>
  taskStatuses: Array<{ value: TaskStatus; label: string }>
  topicStatuses: Array<{ value: TopicStatus; label: string }>
} = {
  subjectColors: [
    { value: 'navy', label: 'Navy', className: 'bg-clinical-navy' },
    { value: 'sage', label: 'Sage', className: 'bg-medical-sage' },
    { value: 'teal', label: 'Teal', className: 'bg-muted-teal' },
    { value: 'sand', label: 'Sand', className: 'bg-[#dccdb8]' },
    { value: 'plum', label: 'Plum', className: 'bg-[#8a6f80]' },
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
}
