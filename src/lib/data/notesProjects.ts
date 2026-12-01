import { z } from 'zod'
import * as tus from 'tus-js-client'

import { ensureFirstYearCurriculum } from './study'
import { firstYearCurriculum } from './firstYearCurriculum'
import { firstYearFlashcards } from './firstYearRevisionBank'
import {
  canonicalChuvsuSubjectName,
  chuvsu2025PlanSource,
  chuvsuRpdUrl,
  chuvsu2025SubjectAliases,
  chuvsu2025Subjects,
  getProgrammeNoteSubjectNames,
} from './chuvsuOfficialPlan2025'
import { browserSupabaseConfig, supabase } from '../supabase/client'
import { StudyDataError } from '../errors'
import type {
  NoteFolder,
  PrivateNote,
  Project,
  ProjectDocument,
  ProjectFolder,
  WorkspaceFile,
} from '../../types/database'

const uuid = z.string().uuid()
const folderName = z.string().trim().min(1).max(120)
const noteInput = z.object({
  title: z.string().trim().min(1).max(240),
  body: z.string().max(1000000),
  folderId: uuid.nullable(),
})
const projectInput = z.object({
  title: z.string().trim().min(1).max(180),
  description: z.string().max(4000),
  status: z.enum(['planning', 'in_progress', 'review', 'completed', 'archived']),
  dueDate: z.iso.date().nullable(),
})
const documentInput = z.object({
  projectId: uuid,
  folderId: uuid.nullable(),
  title: z.string().trim().min(1).max(240),
  body: z.string().max(1000000),
})
const MAX_FILE_SIZE = 50 * 1024 * 1024
const RESUMABLE_UPLOAD_THRESHOLD = 6 * 1024 * 1024

const fileTypes: Record<string, { mime: string; extensions: string[] }> = {
  pdf: { mime: 'application/pdf', extensions: ['pdf'] },
  epub: { mime: 'application/epub+zip', extensions: ['epub'] },
  doc: { mime: 'application/msword', extensions: ['doc'] },
  docx: {
    mime: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    extensions: ['docx'],
  },
  ppt: { mime: 'application/vnd.ms-powerpoint', extensions: ['ppt'] },
  pptx: {
    mime: 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
    extensions: ['pptx'],
  },
  xls: { mime: 'application/vnd.ms-excel', extensions: ['xls'] },
  xlsx: {
    mime: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    extensions: ['xlsx'],
  },
  txt: { mime: 'text/plain', extensions: ['txt'] },
  md: { mime: 'text/markdown', extensions: ['md'] },
  csv: { mime: 'text/csv', extensions: ['csv'] },
  rtf: { mime: 'application/rtf', extensions: ['rtf'] },
  zip: { mime: 'application/zip', extensions: ['zip'] },
  jpg: { mime: 'image/jpeg', extensions: ['jpg', 'jpeg'] },
  jpeg: { mime: 'image/jpeg', extensions: ['jpg', 'jpeg'] },
  png: { mime: 'image/png', extensions: ['png'] },
  webp: { mime: 'image/webp', extensions: ['webp'] },
  mp3: { mime: 'audio/mpeg', extensions: ['mp3'] },
}

function client() {
  if (!supabase)
    throw new StudyDataError('MEDORA is not connected to its private workspace.')
  return supabase
}

async function userId() {
  const { data, error } = await client().auth.getUser()
  if (error || !data.user)
    throw new StudyDataError('Sign in again to access your workspace.')
  return data.user.id
}

async function stableId(value: string) {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(value))
  const bytes = new Uint8Array(digest).slice(0, 16)
  bytes[6] = (bytes[6] & 0x0f) | 0x50
  bytes[8] = (bytes[8] & 0x3f) | 0x80
  const hex = Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0'))
  return `${hex.slice(0, 4).join('')}-${hex.slice(4, 6).join('')}-${hex.slice(6, 8).join('')}-${hex.slice(8, 10).join('')}-${hex.slice(10, 16).join('')}`
}

async function collectWorkspacePages<T extends { id: string }>(
  page: (after: string | null) => PromiseLike<{ data: T[] | null; error: unknown }>,
) {
  const rows: T[] = []
  let after: string | null = null
  for (;;) {
    const result = await page(after)
    if (result.error || !result.data)
      throw new StudyDataError(
        'Your workspace records could not be loaded. Check your connection and retry.',
      )
    rows.push(...result.data)
    if (result.data.length < 250) return rows
    if (rows.length >= 20000)
      throw new StudyDataError(
        'This workspace exceeds the 20,000-record loading limit. No partial results are displayed.',
      )
    after = result.data[result.data.length - 1].id
  }
}

function chunks<T>(items: T[], size: number) {
  const result: T[][] = []
  for (let index = 0; index < items.length; index += size)
    result.push(items.slice(index, index + size))
  return result
}

export async function ensureNoteFolderStructure(subjectNames: string[]) {
  await ensureFirstYearCurriculum()
  const owner = await userId()
  const existing = await collectWorkspacePages<{
    id: string
    parent_id: string | null
    name: string
  }>((after) => {
    let query = client()
      .from('note_folders')
      .select('id,parent_id,name')
      .eq('user_id', owner)
      .order('id')
      .limit(250)
    if (after) query = query.gt('id', after)
    return query as unknown as PromiseLike<{
      data: Array<{ id: string; parent_id: string | null; name: string }> | null
      error: unknown
    }>
  })
  const findFolder = (parentId: string | null, names: string[]) =>
    existing.find(
      (folder) =>
        folder.parent_id === parentId &&
        names.some(
          (name) => name.toLocaleLowerCase() === folder.name.toLocaleLowerCase(),
        ),
    )
  const existingRoot = findFolder(null, ['My Subjects'])
  const existingGeneral = findFolder(null, ['General Notes'])
  const rootId = existingRoot?.id ?? (await stableId(`${owner}:notes:subjects`))
  const generalId = existingGeneral?.id ?? (await stableId(`${owner}:notes:general`))
  const rows: Array<{
    id: string
    user_id: string
    parent_id: string | null
    name: string
    position: number
  }> = []
  if (!existingRoot)
    rows.push({
      id: rootId,
      user_id: owner,
      parent_id: null,
      name: 'My Subjects',
      position: 0,
    })
  if (!existingGeneral)
    rows.push({
      id: generalId,
      user_id: owner,
      parent_id: null,
      name: 'General Notes',
      position: 1,
    })

  const subjects = [...new Set(subjectNames.map(canonicalChuvsuSubjectName))]
  for (const [index, subject] of subjects.entries()) {
    const aliases = chuvsu2025SubjectAliases[subject] ?? []
    const existingSubject = findFolder(rootId, [subject, ...aliases])
    const subjectId =
      existingSubject?.id ??
      (await stableId(`${owner}:notes:subject:${subject.toLowerCase()}`))
    if (!existingSubject) {
      rows.push({
        id: subjectId,
        user_id: owner,
        parent_id: rootId,
        name: subject,
        position: index,
      })
    }
    for (const [childIndex, childName] of [
      'Lecture Notes',
      'Practical & Lab',
      'Exam Revision',
      'Official Course Materials',
    ].entries()) {
      if (findFolder(subjectId, [childName])) continue
      rows.push({
        id: await stableId(
          `${owner}:notes:subject:${subject.toLowerCase()}:${childName.toLowerCase()}`,
        ),
        user_id: owner,
        parent_id: subjectId,
        name: childName,
        position: childIndex,
      })
    }
  }
  if (rows.length) {
    const { error } = await client().from('note_folders').upsert(rows, {
      onConflict: 'id',
      ignoreDuplicates: true,
    })
    if (error)
      throw new StudyDataError('Your subject note folders could not be prepared.')
  }

  const { error: legacyNotesError } = await client()
    .from('private_notes')
    .update({ folder_id: generalId })
    .eq('user_id', owner)
    .is('folder_id', null)
  if (legacyNotesError)
    throw new StudyDataError(
      'Your existing notes could not be moved into General Notes.',
    )
}

async function ensureProgrammeStarterNotes(owner: string) {
  const programmeSeedKey = 'chuvsu-2025-course-references-v1'
  const yearOneSeedKey = 'medora-year1-study-guides-v1'
  const seedKeys = [programmeSeedKey, yearOneSeedKey]
  const { data: existingSeeds, error: seedReadError } = await client()
    .from('curriculum_seed_state')
    .select('seed_key')
    .eq('user_id', owner)
    .in('seed_key', seedKeys)
  if (seedReadError || !existingSeeds)
    throw new StudyDataError('Your study-library setup could not be checked.')
  const seeded = new Set(existingSeeds.map((row) => row.seed_key))
  const addProgrammeReferences = !seeded.has(programmeSeedKey)
  const addYearOneGuides = !seeded.has(yearOneSeedKey)
  if (!addProgrammeReferences && !addYearOneGuides) return

  const folders = await collectWorkspacePages<{
    id: string
    parent_id: string | null
    name: string
  }>((after) => {
    let query = client()
      .from('note_folders')
      .select('id,parent_id,name')
      .eq('user_id', owner)
      .order('id')
      .limit(250)
    if (after) query = query.gt('id', after)
    return query as unknown as PromiseLike<{
      data: Array<{ id: string; parent_id: string | null; name: string }> | null
      error: unknown
    }>
  })
  const root = folders.find(
    (folder) => folder.parent_id === null && folder.name === 'My Subjects',
  )
  if (!root)
    throw new StudyDataError(
      'Your subject folder structure is incomplete. Reload Notes to repair it.',
    )
  const subjectFolder = (name: string) =>
    folders.find(
      (folder) =>
        folder.parent_id === root.id &&
        folder.name.toLocaleLowerCase() === name.toLocaleLowerCase(),
    )
  const childFolder = (parentId: string, name: string) =>
    folders.find(
      (folder) =>
        folder.parent_id === parentId &&
        folder.name.toLocaleLowerCase() === name.toLocaleLowerCase(),
    )

  const noteRows: Array<{
    id: string
    user_id: string
    folder_id: string
    title: string
    body: string
  }> = []

  if (addProgrammeReferences) {
    for (const subject of chuvsu2025Subjects) {
      const canonicalName = canonicalChuvsuSubjectName(subject.name)
      const parent = subjectFolder(canonicalName)
      const destination = parent
        ? childFolder(parent.id, 'Official Course Materials')
        : undefined
      if (!destination)
        throw new StudyDataError(
          `The official-material folder for ${subject.name} is missing.`,
        )
      noteRows.push({
        id: await stableId(
          `${owner}:notes:chuvsu-2025-reference:${canonicalName.toLocaleLowerCase()}`,
        ),
        user_id: owner,
        folder_id: destination.id,
        title: `Official programme reference · ${subject.name}`,
        body: [
          `# ${subject.name}`,
          '',
          `**Official course title:** ${subject.officialName}`,
          `**Programme:** ${chuvsu2025PlanSource.programme}`,
          `**Institution:** ${chuvsu2025PlanSource.institution}`,
          `**Curriculum block:** ${subject.block}`,
          `**Programme category:** ${subject.group.replaceAll('_', ' ')}`,
          `**Official RPD:** ${chuvsuRpdUrl(subject) ?? 'No direct RPD link is listed for this entry in the published plan.'}`,
          '',
          '## Official source',
          chuvsu2025PlanSource.url,
          '',
          'Open the official plan and follow this discipline to its current Рабочая программа дисциплины (RPD), annotation and assessment materials where published.',
          '',
          '## Important',
          chuvsu2025PlanSource.note,
          '',
          'This reference is an index, not a substitute for the official RPD, cohort timetable or instructor instructions.',
        ].join('\n'),
      })
    }
  }

  if (addYearOneGuides) {
    for (const subject of firstYearCurriculum) {
      const canonicalName = canonicalChuvsuSubjectName(subject.name)
      const parent = subjectFolder(canonicalName)
      const destination = parent ? childFolder(parent.id, 'Lecture Notes') : undefined
      if (!destination)
        throw new StudyDataError(
          `The lecture-notes folder for ${subject.name} is missing.`,
        )
      const cards = firstYearFlashcards.filter(
        (card) => canonicalChuvsuSubjectName(card.subject) === canonicalName,
      )
      const recall = cards.length
        ? [
            '## Quick recall',
            ...cards.flatMap((card) => [`**Q. ${card.front}**`, card.back, '']),
          ]
        : []
      noteRows.push({
        id: await stableId(
          `${owner}:notes:medora-year1-guide:${canonicalName.toLocaleLowerCase()}`,
        ),
        user_id: owner,
        folder_id: destination.id,
        title: `Year 1 starter study guide · ${subject.name}`,
        body: [
          `# ${subject.name}`,
          '',
          subject.description,
          '',
          '## Topic-by-topic learning path',
          ...subject.topics.map((topic, index) => `${index + 1}. ${topic}`),
          '',
          ...recall,
          '## Suggested study method',
          '1. Work through the topics in order alongside your lecture material.',
          '2. Ask the MEDORA tutor to explain mechanisms and unfamiliar terms.',
          '3. Use the subject flashcards and quiz to check recall.',
          '4. Add your own lecture annotations and practical observations in this folder.',
          '',
          '## Scope and accuracy',
          'This is a MEDORA English-first foundation guide, not an official university lecture handout or cohort-specific semester syllabus. Use the official course reference in the adjacent Official Course Materials folder for assessed requirements.',
        ].join('\n'),
      })
    }
  }

  if (noteRows.length) {
    const { error } = await client().from('private_notes').upsert(noteRows, {
      onConflict: 'id',
      ignoreDuplicates: true,
    })
    if (error)
      throw new StudyDataError('Your preloaded course notes could not be prepared.')
  }
  const newSeedRows = seedKeys
    .filter((key) => !seeded.has(key))
    .map((seed_key) => ({ user_id: owner, seed_key }))
  if (newSeedRows.length) {
    const { error } = await client().from('curriculum_seed_state').upsert(newSeedRows, {
      onConflict: 'user_id,seed_key',
      ignoreDuplicates: true,
    })
    if (error)
      throw new StudyDataError(
        'Your preloaded study notes could not be marked as ready.',
      )
  }
}

export async function loadNotesWorkspace() {
  await ensureFirstYearCurriculum()
  const owner = await userId()
  const { data: subjects, error: subjectsError } = await client()
    .from('subjects')
    .select('name')
    .eq('user_id', owner)
    .eq('archived', false)
    .order('position')
  if (subjectsError || !subjects)
    throw new StudyDataError('Your subject list could not be loaded.')
  await ensureNoteFolderStructure(
    getProgrammeNoteSubjectNames(subjects.map((subject) => subject.name)),
  )
  await ensureProgrammeStarterNotes(owner)
  const [folders, notes, files] = await Promise.all([
    collectWorkspacePages<NoteFolder>((after) => {
      let query = client().from('note_folders').select('*').order('id').limit(250)
      if (after) query = query.gt('id', after)
      return query as unknown as PromiseLike<{
        data: NoteFolder[] | null
        error: unknown
      }>
    }),
    collectWorkspacePages<PrivateNote>((after) => {
      let query = client().from('private_notes').select('*').order('id').limit(250)
      if (after) query = query.gt('id', after)
      return query as unknown as PromiseLike<{
        data: PrivateNote[] | null
        error: unknown
      }>
    }),
    collectWorkspacePages<WorkspaceFile>((after) => {
      let query = client()
        .from('workspace_files')
        .select('*')
        .not('note_folder_id', 'is', null)
        .order('id')
        .limit(250)
      if (after) query = query.gt('id', after)
      return query as unknown as PromiseLike<{
        data: WorkspaceFile[] | null
        error: unknown
      }>
    }),
  ])
  return {
    folders: folders.sort(
      (a, b) => a.position - b.position || a.name.localeCompare(b.name),
    ),
    notes: notes.sort(
      (a, b) => b.updated_at.localeCompare(a.updated_at) || a.id.localeCompare(b.id),
    ),
    files: files.sort(
      (a, b) => b.created_at.localeCompare(a.created_at) || a.id.localeCompare(b.id),
    ),
  }
}

export async function createNoteFolder(name: string, parentId: string | null) {
  const owner = await userId()
  const value = folderName.parse(name)
  const { data, error } = await client()
    .from('note_folders')
    .insert({
      user_id: owner,
      name: value,
      parent_id: parentId ? uuid.parse(parentId) : null,
    })
    .select('*')
    .single()
  if (error || !data)
    throw new StudyDataError(
      'Folder could not be created. Check whether its name already exists.',
    )
  return data as NoteFolder
}

export async function createPrivateNote(input: unknown) {
  const owner = await userId()
  const value = noteInput.parse(input)
  const { data, error } = await client()
    .from('private_notes')
    .insert({
      user_id: owner,
      folder_id: value.folderId,
      title: value.title,
      body: value.body,
    })
    .select('*')
    .single()
  if (error || !data) throw new StudyDataError('Note could not be saved.')
  return data as PrivateNote
}

export async function updatePrivateNote(id: string, input: unknown) {
  const value = noteInput.parse(input)
  const { data, error } = await client()
    .from('private_notes')
    .update({ folder_id: value.folderId, title: value.title, body: value.body })
    .eq('id', uuid.parse(id))
    .select('*')
    .single()
  if (error || !data) throw new StudyDataError('Note could not be updated.')
  return data as PrivateNote
}

export async function deletePrivateNote(id: string) {
  const { data, error } = await client()
    .from('private_notes')
    .delete()
    .eq('id', uuid.parse(id))
    .select('id')
    .single()
  if (error || !data) throw new StudyDataError('Note could not be deleted.')
}

async function uploadResumableFile(
  path: string,
  file: File,
  mimeType: string,
  onProgress?: (percentage: number) => void,
) {
  const config = browserSupabaseConfig
  if (!config)
    throw new StudyDataError('MEDORA is not connected to its private workspace.')
  if (!tus.isSupported)
    throw new StudyDataError(
      'Your browser does not support reliable large-file uploads. Update your browser or choose a smaller file.',
    )
  const { data, error } = await client().auth.getSession()
  const accessToken = data.session?.access_token
  if (error || !accessToken)
    throw new StudyDataError('Your session expired. Sign in again before uploading.')

  const projectUrl = new URL(config.url)
  const projectMatch = projectUrl.hostname.match(/^([a-z0-9-]+)\.supabase\.co$/i)
  const endpoint = projectMatch
    ? `${projectUrl.protocol}//${projectMatch[1]}.storage.supabase.co/storage/v1/upload/resumable`
    : `${projectUrl.origin}/storage/v1/upload/resumable`

  await new Promise<void>((resolve, reject) => {
    const upload = new tus.Upload(file, {
      endpoint,
      retryDelays: [0, 3000, 5000, 10000, 20000],
      headers: {
        authorization: `Bearer ${accessToken}`,
        apikey: config.key,
      },
      uploadDataDuringCreation: true,
      storeFingerprintForResuming: false,
      metadata: {
        bucketName: 'private-media',
        objectName: path,
        contentType: mimeType,
        cacheControl: '3600',
      },
      chunkSize: RESUMABLE_UPLOAD_THRESHOLD,
      onError: reject,
      onProgress: (uploaded, total) => {
        onProgress?.(total > 0 ? Math.round((uploaded / total) * 100) : 0)
      },
      onSuccess: () => {
        onProgress?.(100)
        resolve()
      },
    })
    upload.start()
  })
}

export async function uploadWorkspaceFile(
  file: File,
  destination: { noteFolderId?: string; projectFolderId?: string },
  onProgress?: (percentage: number) => void,
) {
  const owner = await userId()
  if (Boolean(destination.noteFolderId) === Boolean(destination.projectFolderId))
    throw new StudyDataError('Choose exactly one destination folder.')
  if (file.size < 1 || file.size > MAX_FILE_SIZE)
    throw new StudyDataError('Choose a file up to 50 MB in size.')
  const extension = file.name.split('.').pop()?.toLowerCase() ?? ''
  const descriptor = fileTypes[extension]
  if (!descriptor) throw new StudyDataError('This file type is not supported.')
  if (file.type && file.type !== descriptor.mime)
    throw new StudyDataError('The file type does not match its extension.')
  const id = crypto.randomUUID()
  const path = `${owner}/${id}.${extension}`
  const originalStem = file.name.slice(0, file.name.lastIndexOf('.'))
  const safeStem =
    Array.from(originalStem.replaceAll('/', '_').replaceAll('\\', '_'))
      .filter((character) => {
        const code = character.charCodeAt(0)
        return code >= 32 && code !== 127
      })
      .join('')
      .trim()
      .slice(0, 240) || 'upload'
  const safeFileName = `${safeStem}.${extension}`
  const { data, error } = await client()
    .from('workspace_files')
    .insert({
      user_id: owner,
      note_folder_id: destination.noteFolderId
        ? uuid.parse(destination.noteFolderId)
        : null,
      project_folder_id: destination.projectFolderId
        ? uuid.parse(destination.projectFolderId)
        : null,
      file_name: safeFileName,
      mime_type: descriptor.mime,
      byte_size: file.size,
      storage_path: path,
    })
    .select('*')
    .single()
  if (error || !data) {
    throw new StudyDataError(
      'File metadata could not be saved. The uploaded file was rolled back.',
    )
  }
  try {
    if (file.size > RESUMABLE_UPLOAD_THRESHOLD) {
      await uploadResumableFile(path, file, descriptor.mime, onProgress)
    } else {
      const { error: uploadError } = await client()
        .storage.from('private-media')
        .upload(path, file, { contentType: descriptor.mime, upsert: false })
      if (uploadError) throw uploadError
      onProgress?.(100)
    }
  } catch {
    try {
      const existingPaths = await listExistingWorkspaceStoragePaths(owner)
      if (existingPaths.has(path)) {
        const { error: storageCleanupError } = await client()
          .storage.from('private-media')
          .remove([path])
        if (storageCleanupError) throw storageCleanupError
      }
      const { error: cleanupError } = await client()
        .from('workspace_files')
        .delete()
        .eq('id', data.id)
      if (cleanupError) throw cleanupError
    } catch {
      throw new StudyDataError(
        'Upload failed and cleanup could not be verified. Keep this page open and retry before uploading the same file again.',
      )
    }
    throw new StudyDataError(
      'File upload failed. The incomplete upload was rolled back. Check your connection and retry.',
    )
  }
  return data as WorkspaceFile
}

export async function openWorkspaceFile(file: WorkspaceFile) {
  const { data, error } = await client()
    .storage.from('private-media')
    .createSignedUrl(file.storage_path, 60)
  if (error || !data?.signedUrl)
    throw new StudyDataError('This private file could not be opened.')
  return data.signedUrl
}

async function listExistingWorkspaceStoragePaths(owner: string) {
  const paths = new Set<string>()
  for (let offset = 0; offset <= 20000; offset += 1000) {
    const { data, error } = await client()
      .storage.from('private-media')
      .list(owner, { limit: 1000, offset, sortBy: { column: 'name', order: 'asc' } })
    if (error || !data)
      throw new StudyDataError(
        'Private file storage could not be checked before cleanup.',
      )
    for (const item of data) {
      if (item.id) paths.add(`${owner}/${item.name}`)
    }
    if (data.length < 1000) return paths
  }
  throw new StudyDataError(
    'This account has too many stored files to clean up in one operation.',
  )
}

export async function deleteWorkspaceFile(id: string) {
  const owner = await userId()
  const fileId = uuid.parse(id)
  const { data: file, error: readError } = await client()
    .from('workspace_files')
    .select('storage_path')
    .eq('id', fileId)
    .single()
  if (readError || !file) throw new StudyDataError('File could not be found.')
  const existingPaths = await listExistingWorkspaceStoragePaths(owner)
  if (existingPaths.has(file.storage_path)) {
    const { error: storageError } = await client()
      .storage.from('private-media')
      .remove([file.storage_path])
    if (storageError)
      throw new StudyDataError('The stored file could not be removed. Try again.')
  }
  const { error } = await client().from('workspace_files').delete().eq('id', fileId)
  if (error)
    throw new StudyDataError(
      'The file was removed from storage but its record could not be cleared. Retry to finish cleanup.',
    )
}

export async function loadProjectsWorkspace() {
  const owner = await userId()
  const [projects, folders, documents, files] = await Promise.all([
    collectWorkspacePages<Project>((after) => {
      let query = client().from('projects').select('*').order('id').limit(250)
      if (after) query = query.gt('id', after)
      return query as unknown as PromiseLike<{ data: Project[] | null; error: unknown }>
    }),
    collectWorkspacePages<ProjectFolder>((after) => {
      let query = client().from('project_folders').select('*').order('id').limit(250)
      if (after) query = query.gt('id', after)
      return query as unknown as PromiseLike<{
        data: ProjectFolder[] | null
        error: unknown
      }>
    }),
    collectWorkspacePages<ProjectDocument>((after) => {
      let query = client().from('project_documents').select('*').order('id').limit(250)
      if (after) query = query.gt('id', after)
      return query as unknown as PromiseLike<{
        data: ProjectDocument[] | null
        error: unknown
      }>
    }),
    collectWorkspacePages<WorkspaceFile>((after) => {
      let query = client()
        .from('workspace_files')
        .select('*')
        .not('project_folder_id', 'is', null)
        .order('id')
        .limit(250)
      if (after) query = query.gt('id', after)
      return query as unknown as PromiseLike<{
        data: WorkspaceFile[] | null
        error: unknown
      }>
    }),
  ])
  return {
    projects: projects.sort(
      (a, b) => a.position - b.position || b.updated_at.localeCompare(a.updated_at),
    ),
    folders: folders.sort(
      (a, b) => a.position - b.position || a.name.localeCompare(b.name),
    ),
    documents: documents.sort(
      (a, b) => a.position - b.position || a.title.localeCompare(b.title),
    ),
    files: files.sort(
      (a, b) => b.created_at.localeCompare(a.created_at) || a.id.localeCompare(b.id),
    ),
    owner,
  }
}

export async function createProject(input: unknown) {
  const owner = await userId()
  const value = projectInput.parse(input)
  const { data, error } = await client()
    .from('projects')
    .insert({
      user_id: owner,
      title: value.title,
      description: value.description,
      status: value.status,
      due_date: value.dueDate,
    })
    .select('*')
    .single()
  if (error || !data) throw new StudyDataError('Project could not be created.')
  return data as Project
}

export async function updateProject(id: string, input: unknown) {
  const value = projectInput.parse(input)
  const { data, error } = await client()
    .from('projects')
    .update({
      title: value.title,
      description: value.description,
      status: value.status,
      due_date: value.dueDate,
    })
    .eq('id', uuid.parse(id))
    .select('*')
    .single()
  if (error || !data) throw new StudyDataError('Project could not be updated.')
  return data as Project
}

export async function deleteProject(id: string) {
  const projectId = uuid.parse(id)
  const folders = await collectWorkspacePages<{ id: string }>((after) => {
    let query = client()
      .from('project_folders')
      .select('id')
      .eq('project_id', projectId)
      .order('id')
      .limit(250)
    if (after) query = query.gt('id', after)
    return query as unknown as PromiseLike<{
      data: Array<{ id: string }> | null
      error: unknown
    }>
  })
  const folderIds = folders.map((folder) => folder.id)
  if (folderIds.length) {
    const files = await collectWorkspacePages<{ id: string; storage_path: string }>(
      (after) => {
        let query = client()
          .from('workspace_files')
          .select('id,storage_path')
          .in('project_folder_id', folderIds)
          .order('id')
          .limit(250)
        if (after) query = query.gt('id', after)
        return query as unknown as PromiseLike<{
          data: Array<{ id: string; storage_path: string }> | null
          error: unknown
        }>
      },
    )
    if (files.length) {
      const existingPaths = await listExistingWorkspaceStoragePaths(await userId())
      const storedFiles = files.filter((file) => existingPaths.has(file.storage_path))
      for (const batch of chunks(storedFiles, 100)) {
        const { error: storageError } = await client()
          .storage.from('private-media')
          .remove(batch.map((file) => file.storage_path))
        if (storageError)
          throw new StudyDataError(
            'Attachment cleanup stopped. The project remains; retrying will safely skip files already removed.',
          )
      }
      for (const batch of chunks(files, 250)) {
        const { error: metadataError } = await client()
          .from('workspace_files')
          .delete()
          .in(
            'id',
            batch.map((file) => file.id),
          )
        if (metadataError)
          throw new StudyDataError(
            'Project files were removed from storage, but their records need cleanup. Retry project deletion.',
          )
      }
    }
  }
  const { data, error } = await client()
    .from('projects')
    .delete()
    .eq('id', projectId)
    .select('id')
    .single()
  if (error || !data) throw new StudyDataError('Project could not be deleted.')
}

export async function createProjectFolder(
  projectId: string,
  name: string,
  parentId: string | null,
) {
  const owner = await userId()
  const { data, error } = await client()
    .from('project_folders')
    .insert({
      user_id: owner,
      project_id: uuid.parse(projectId),
      name: folderName.parse(name),
      parent_id: parentId ? uuid.parse(parentId) : null,
    })
    .select('*')
    .single()
  if (error || !data) throw new StudyDataError('Project folder could not be created.')
  return data as ProjectFolder
}

export async function createProjectDocument(input: unknown) {
  const owner = await userId()
  const value = documentInput.parse(input)
  const { data, error } = await client()
    .from('project_documents')
    .insert({
      user_id: owner,
      project_id: value.projectId,
      folder_id: value.folderId,
      title: value.title,
      body: value.body,
    })
    .select('*')
    .single()
  if (error || !data) throw new StudyDataError('Project document could not be saved.')
  return data as ProjectDocument
}

export async function updateProjectDocument(id: string, input: unknown) {
  const value = documentInput.parse(input)
  const { data, error } = await client()
    .from('project_documents')
    .update({
      project_id: value.projectId,
      folder_id: value.folderId,
      title: value.title,
      body: value.body,
    })
    .eq('id', uuid.parse(id))
    .select('*')
    .single()
  if (error || !data) throw new StudyDataError('Project document could not be updated.')
  return data as ProjectDocument
}

export async function deleteProjectDocument(id: string) {
  const { data, error } = await client()
    .from('project_documents')
    .delete()
    .eq('id', uuid.parse(id))
    .select('id')
    .single()
  if (error || !data) throw new StudyDataError('Project document could not be deleted.')
}
