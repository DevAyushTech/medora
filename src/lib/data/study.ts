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
import { firstYearCurriculum, curriculumSeedSummary } from './firstYearCurriculum'
import { firstYearFlashcards, firstYearQuizBank } from './firstYearRevisionBank'
import {
  chuvsu2025PlanSource,
  chuvsu2025Subjects,
  chuvsu2025SubjectAliases,
} from './chuvsuOfficialPlan2025'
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

const curriculumSeededUsers = new Map<string, Promise<void>>()

const curriculumSubjectCatalog = [
  ...firstYearCurriculum.map((subject, position) => ({
    name: subject.name,
    description: subject.description,
    color: subject.color,
    position,
  })),
  ...chuvsu2025Subjects.map((subject, index) => ({
    name: subject.name,
    description: `${chuvsu2025PlanSource.title}. Official discipline: ${subject.officialName}. Programme block: ${subject.block}. The public plan lists this discipline but does not specify the individual student's semester sequence or detailed topic list. Source: ${chuvsu2025PlanSource.url}`,
    color:
      subject.group === 'medical_foundation'
        ? ('sage' as const)
        : subject.group === 'clinical_medicine'
          ? ('navy' as const)
          : subject.group === 'clinical_practice'
            ? ('teal' as const)
            : subject.group === 'elective'
              ? ('plum' as const)
              : ('sand' as const),
    position: 100 + index,
  })),
].filter(
  (subject, index, all) =>
    all.findIndex(
      (candidate) =>
        candidate.name.toLocaleLowerCase() === subject.name.toLocaleLowerCase(),
    ) === index,
)

const subjectAliasToCanonical = new Map(
  Object.entries(chuvsu2025SubjectAliases).flatMap(([canonical, aliases]) =>
    aliases.map(
      (alias) => [alias.toLocaleLowerCase(), canonical.toLocaleLowerCase()] as const,
    ),
  ),
)

async function stableSeedUuid(value: string) {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(value))
  const bytes = new Uint8Array(digest).slice(0, 16)
  bytes[6] = (bytes[6] & 0x0f) | 0x50
  bytes[8] = (bytes[8] & 0x3f) | 0x80
  const hex = Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0'))
  return `${hex.slice(0, 4).join('')}-${hex.slice(4, 6).join('')}-${hex.slice(6, 8).join('')}-${hex.slice(8, 10).join('')}-${hex.slice(10, 16).join('')}`
}

function studyLocalDate(timeZone: string) {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(new Date())
  const value = Object.fromEntries(parts.map((part) => [part.type, part.value]))
  return `${value.year}-${value.month}-${value.day}`
}

function studyPlanDueDate(startDate: string, weekdayOffset: number) {
  const [year, month, day] = startDate.split('-').map(Number)
  const date = new Date(Date.UTC(year, month - 1, day))
  while (date.getUTCDay() === 0 || date.getUTCDay() === 6)
    date.setUTCDate(date.getUTCDate() + 1)
  let remaining = weekdayOffset
  while (remaining > 0) {
    date.setUTCDate(date.getUTCDate() + 1)
    if (date.getUTCDay() !== 0 && date.getUTCDay() !== 6) remaining -= 1
  }
  return date.toISOString().slice(0, 10)
}

/**
 * Provision the official ChuvSU programme subject catalogue and Year 1 starter map.
 * Existing subjects, progress and user-defined records are retained.
 */
export async function ensureFirstYearCurriculum() {
  const client = requireClient()
  const userId = await currentUserId()
  const existingPromise = curriculumSeededUsers.get(userId)
  if (existingPromise) return existingPromise

  const seedPromise = (async () => {
    const { data: preferences, error: preferencesError } = await client
      .from('user_preferences')
      .select('university,program,timezone')
      .eq('user_id', userId)
      .single()
    if (preferencesError || !preferences)
      throw new StudyDataError('Your study profile could not be prepared.')

    const preferenceUpdates: {
      university?: string
      program?: string
      timezone?: string
    } = {}
    if (!preferences.university.trim())
      preferenceUpdates.university = curriculumSeedSummary.university
    if (!preferences.program.trim() || preferences.program === 'MBBS')
      preferenceUpdates.program = 'General Medicine (31.05.01)'
    if (preferences.timezone === 'UTC')
      preferenceUpdates.timezone = curriculumSeedSummary.timezone
    if (Object.keys(preferenceUpdates).length) {
      const { error } = await client
        .from('user_preferences')
        .update(preferenceUpdates)
        .eq('user_id', userId)
      if (error) throw new StudyDataError('Your study profile could not be prepared.')
    }

    const { data: currentSubjects, error: subjectReadError } = await client
      .from('subjects')
      .select('id,name')
      .eq('user_id', userId)
    if (subjectReadError || !currentSubjects)
      throw new StudyDataError('Your preloaded curriculum could not be read.')

    const existingCanonicalNames = new Set(
      currentSubjects.map((subject) => {
        const normalized = subject.name.trim().toLocaleLowerCase()
        return subjectAliasToCanonical.get(normalized) ?? normalized
      }),
    )
    const missingSubjects = curriculumSubjectCatalog
      .filter(
        (subject) => !existingCanonicalNames.has(subject.name.toLocaleLowerCase()),
      )
      .map((subject) => ({ user_id: userId, ...subject }))

    if (missingSubjects.length) {
      const { error } = await client.from('subjects').upsert(missingSubjects, {
        onConflict: 'user_id,name',
        ignoreDuplicates: true,
      })
      if (error) throw new StudyDataError('Your preloaded subjects could not be saved.')
    }

    const { data: seededSubjects, error: seededSubjectError } = await client
      .from('subjects')
      .select('id,name')
      .eq('user_id', userId)
    if (seededSubjectError || !seededSubjects)
      throw new StudyDataError('Your preloaded subjects could not be loaded.')

    const subjectIds = new Map(
      seededSubjects.map((subject) => [
        subject.name.trim().toLocaleLowerCase(),
        subject.id,
      ]),
    )
    for (const [alias, canonical] of subjectAliasToCanonical) {
      if (!subjectIds.has(canonical)) {
        const aliasId = subjectIds.get(alias)
        if (aliasId) subjectIds.set(canonical, aliasId)
      }
    }
    const { data: currentTopics, error: topicReadError } = await client
      .from('topics')
      .select('id,subject_id,title')
      .eq('user_id', userId)
    if (topicReadError || !currentTopics)
      throw new StudyDataError('Your preloaded topics could not be read.')

    const existingTopicKeys = new Set(
      currentTopics.map(
        (topic) => `${topic.subject_id}:${topic.title.trim().toLocaleLowerCase()}`,
      ),
    )
    const topicRows = firstYearCurriculum.flatMap((subject, subjectIndex) => {
      const subjectId = subjectIds.get(subject.name.toLocaleLowerCase())
      if (!subjectId) return []
      return subject.topics.flatMap((title, position) => {
        const key = `${subjectId}:${title.toLocaleLowerCase()}`
        if (existingTopicKeys.has(key)) return []
        return [
          {
            user_id: userId,
            subject_id: subjectId,
            title,
            position: position + subjectIndex * 100,
            status: 'not_started' as const,
          },
        ]
      })
    })

    if (topicRows.length) {
      const { error } = await client.from('topics').upsert(topicRows, {
        onConflict: 'user_id,subject_id,title',
        ignoreDuplicates: true,
      })
      if (error) throw new StudyDataError('Your preloaded topics could not be saved.')
    }

    const { data: seedState, error: seedStateError } = await client
      .from('curriculum_seed_state')
      .select('seed_key')
      .eq('user_id', userId)
      .eq('seed_key', 'medora-year1-study-kit-v1')
      .maybeSingle()
    if (seedStateError)
      throw new StudyDataError('Your study starter pack status could not be checked.')

    if (!seedState) {
      const { data: allTopics, error: allTopicsError } = await client
        .from('topics')
        .select('id,subject_id,title')
        .eq('user_id', userId)
      if (allTopicsError || !allTopics)
        throw new StudyDataError('Your preloaded study topics could not be loaded.')
      const topicIds = new Map(
        allTopics.map((topic) => [
          `${topic.subject_id}:${topic.title.trim().toLocaleLowerCase()}`,
          topic.id,
        ]),
      )

      const { data: existingSeedCards, error: seedCardReadError } = await client
        .from('flashcards')
        .select('tags')
        .eq('user_id', userId)
        .contains('tags', ['medora-year1'])
      if (seedCardReadError || !existingSeedCards)
        throw new StudyDataError('Your starter flashcard library could not be checked.')
      const existingCardKeys = new Set(
        existingSeedCards.flatMap((card) =>
          card.tags.filter((tag) => tag !== 'medora-year1'),
        ),
      )
      const flashcardRows = await Promise.all(
        firstYearFlashcards.map(async (card) => {
          const subjectId = subjectIds.get(card.subject.toLocaleLowerCase())
          const topicId = subjectId
            ? topicIds.get(`${subjectId}:${card.topic.toLocaleLowerCase()}`)
            : undefined
          if (!subjectId || !topicId || existingCardKeys.has(card.key)) return null
          return {
            id: await stableSeedUuid(`${userId}:medora-year1-card:${card.key}`),
            user_id: userId,
            subject_id: subjectId,
            topic_id: topicId,
            front: card.front,
            back: card.back,
            tags: ['medora-year1', card.key],
            flagged: false,
          }
        }),
      )
      const readyFlashcards = flashcardRows.filter((row) => row !== null)
      if (readyFlashcards.length) {
        const { error } = await client.from('flashcards').upsert(readyFlashcards, {
          onConflict: 'id',
          ignoreDuplicates: true,
        })
        if (error)
          throw new StudyDataError(
            'Your starter flashcard library could not be prepared.',
          )
      }

      const quizIds = new Map<string, string>()
      const quizRows = await Promise.all(
        firstYearQuizBank.map(async (quiz) => {
          const subjectId = subjectIds.get(quiz.subject.toLocaleLowerCase())
          if (!subjectId) return null
          const id = await stableSeedUuid(`${userId}:medora-year1-quiz:${quiz.key}`)
          quizIds.set(quiz.key, id)
          return {
            id,
            user_id: userId,
            subject_id: subjectId,
            title: quiz.title,
            description: quiz.description,
            source: 'sample' as const,
            pass_threshold: 0.7,
          }
        }),
      )
      const readyQuizzes = quizRows.filter((row) => row !== null)
      if (readyQuizzes.length) {
        const { error } = await client.from('quizzes').upsert(readyQuizzes, {
          onConflict: 'id',
          ignoreDuplicates: true,
        })
        if (error)
          throw new StudyDataError('Your starter quiz library could not be prepared.')
      }

      const questionRows = await Promise.all(
        firstYearQuizBank.flatMap((quiz) =>
          quiz.questions.map(async (question, position) => {
            const subjectId = subjectIds.get(quiz.subject.toLocaleLowerCase())
            const quizId = quizIds.get(quiz.key)
            const topicId = subjectId
              ? topicIds.get(`${subjectId}:${question.topic.toLocaleLowerCase()}`)
              : undefined
            if (!quizId || !topicId) return null
            return {
              id: await stableSeedUuid(
                `${userId}:medora-year1-question:${question.key}`,
              ),
              user_id: userId,
              quiz_id: quizId,
              topic_id: topicId,
              question_type: 'single_choice' as const,
              prompt: question.prompt,
              options: [...question.options],
              correct_index: question.correctIndex,
              correct_indices: [question.correctIndex],
              explanation: question.explanation,
              marks: 1,
              position,
            }
          }),
        ),
      )
      const readyQuestions = questionRows.filter((row) => row !== null)
      if (readyQuestions.length) {
        const { error } = await client.from('quiz_questions').upsert(readyQuestions, {
          onConflict: 'id',
          ignoreDuplicates: true,
        })
        if (error)
          throw new StudyDataError('Your starter question bank could not be prepared.')
      }

      const topicSequence: { subject: string; title: string }[] = []
      const subjectQueues = firstYearCurriculum.map((subject) => ({
        name: subject.name,
        topics: [...subject.topics],
      }))
      while (subjectQueues.some((subject) => subject.topics.length)) {
        for (const subject of subjectQueues) {
          const title = subject.topics.shift()
          if (title) topicSequence.push({ subject: subject.name, title })
        }
      }
      const today = studyLocalDate(curriculumSeedSummary.timezone)
      const planRows = await Promise.all(
        topicSequence.map(async (topic, index) => {
          const subjectId = subjectIds.get(topic.subject.toLocaleLowerCase())
          const topicId = subjectId
            ? topicIds.get(`${subjectId}:${topic.title.toLocaleLowerCase()}`)
            : undefined
          if (!subjectId || !topicId) return null
          return {
            id: await stableSeedUuid(
              `${userId}:medora-year1-plan:${topic.subject}:${topic.title}`,
            ),
            user_id: userId,
            subject_id: subjectId,
            topic_id: topicId,
            title: `Study: ${topic.title}`,
            description: `${topic.subject}. Review your lecture material, use the MEDORA tutor for clarification, then revise with the subject flashcards and practice quiz. This is a suggested study sequence, not an official university timetable.`,
            due_date: studyPlanDueDate(today, index),
            due_time: null,
            completed: false,
            status: 'pending' as const,
            priority: 'medium' as const,
            estimated_minutes: 45,
            actual_minutes: null,
          }
        }),
      )
      const readyPlanRows = planRows.filter((row) => row !== null)
      if (readyPlanRows.length) {
        const { error } = await client.from('study_tasks').upsert(readyPlanRows, {
          onConflict: 'id',
          ignoreDuplicates: true,
        })
        if (error)
          throw new StudyDataError(
            'Your suggested study roadmap could not be prepared.',
          )
      }

      const { error: seedStateInsertError } = await client
        .from('curriculum_seed_state')
        .upsert(
          { user_id: userId, seed_key: 'medora-year1-study-kit-v1' },
          { onConflict: 'user_id,seed_key', ignoreDuplicates: true },
        )
      if (seedStateInsertError)
        throw new StudyDataError(
          'Your study starter pack could not be marked complete.',
        )
    }
  })()

  curriculumSeededUsers.set(userId, seedPromise)
  try {
    await seedPromise
  } catch (error) {
    curriculumSeededUsers.delete(userId)
    throw error
  }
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
  await ensureFirstYearCurriculum()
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
