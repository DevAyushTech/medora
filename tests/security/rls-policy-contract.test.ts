import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'

const migration = readFileSync(
  resolve(process.cwd(), 'supabase/migrations/20261011000000_secure_foundation.sql'),
  'utf8',
)
const storage = readFileSync(
  resolve(process.cwd(), 'supabase/migrations/20261011000001_private_storage.sql'),
  'utf8',
)
const integrity = readFileSync(
  resolve(process.cwd(), 'supabase/migrations/20261011000003_workspace_integrity.sql'),
  'utf8',
)
const revision = readFileSync(
  resolve(process.cwd(), 'supabase/migrations/20261011000004_revision_quizzes.sql'),
  'utf8',
)
const birthday = readFileSync(
  resolve(process.cwd(), 'supabase/migrations/20261011000005_private_birthday.sql'),
  'utf8',
)
const tutorUsage = readFileSync(
  resolve(process.cwd(), 'supabase/migrations/20261011000006_ai_tutor_usage.sql'),
  'utf8',
)
const workspace = readFileSync(
  resolve(
    process.cwd(),
    'supabase/migrations/20261201174341_notes_projects_workspace.sql',
  ),
  'utf8',
)
const rpcHardening = readFileSync(
  resolve(
    process.cwd(),
    'supabase/migrations/20261201180755_move_owner_scoped_rpcs_to_private_schema.sql',
  ),
  'utf8',
)

const tables = [
  'profiles',
  'user_preferences',
  'subjects',
  'topics',
  'study_tasks',
  'private_notes',
  'flashcards',
  'review_events',
  'quizzes',
  'quiz_questions',
  'quiz_attempts',
  'quiz_responses',
  'memories',
  'letters',
  'birthday_settings',
  'media_assets',
]

describe('RLS migration contract', () => {
  it('enables RLS and owner policies for every application table', () => {
    for (const table of tables) {
      expect(migration).toContain(
        `alter table public.${table} enable row level security`,
      )
      expect(migration).toMatch(
        new RegExp(`create policy [^\\n]+ on public\\.${table}[^\\n]+auth\\.uid\\(\\)`),
      )
    }
  })

  it('revokes anonymous table access and protects storage ownership', () => {
    expect(migration).toContain('revoke all on all tables in schema public from anon')
    expect(storage).toContain('public = false')
    expect(storage).toContain("bucket_id = 'private-media'")
    expect(storage).toContain('owner_id = (select auth.uid()::text)')
    expect(storage).toContain('array_length(storage.foldername(name), 1) = 1')
    expect(storage).toContain(
      '(storage.foldername(name))[1] = (select auth.uid()::text)',
    )
    expect(integrity).toContain('create function public.reorder_topics')
    expect(integrity).toContain('create function public.save_workspace_preferences')
    expect(integrity).toContain(
      'revoke all on all tables in schema public from public, anon, authenticated',
    )
    expect(revision).toContain('create function public.record_flashcard_review')
    expect(revision).toContain('create function public.start_quiz_attempt')
    expect(revision).toContain('create function public.submit_quiz_attempt')
    expect(revision).toContain(
      "question_type in ('single_choice', 'multiple_select', 'true_false')",
    )
    expect(revision).toContain(
      'revoke all on public.flashcards, public.review_events, public.quiz_attempts, public.quiz_responses from public, anon, authenticated',
    )
    expect(birthday).toContain('add column reveal_at timestamptz')
    expect(birthday).toContain('create function medora_private.birthday_released')
    expect(birthday).toContain('create function public.get_birthday_release_state()')
    expect(birthday).toContain('letters_select_released_own')
    expect(birthday).toContain('memories_select_released_own')
    expect(birthday).toContain('private_media_select_own')
    expect(birthday).toContain(
      'grant select on public.birthday_settings to authenticated',
    )
    expect(birthday).toContain(
      'revoke all on public.letters from public, anon, authenticated',
    )
    expect(tutorUsage).toContain('create table public.tutor_access')
    expect(tutorUsage).toContain('create table public.tutor_usage_daily')
    expect(tutorUsage).toContain('create table public.tutor_requests')
    expect(tutorUsage).toContain(
      'alter table public.tutor_usage_daily enable row level security',
    )
    expect(tutorUsage).toContain('revoke all on function public.reserve_tutor_request')
    expect(tutorUsage).toContain(
      'grant execute on function public.reserve_tutor_request',
    )
    expect(tutorUsage).toContain('to service_role')
  })

  it('keeps notes and project files owner-scoped without bypassing private birthday media release rules', () => {
    for (const table of [
      'curriculum_seed_state',
      'note_folders',
      'projects',
      'project_folders',
      'project_documents',
      'workspace_files',
    ]) {
      expect(workspace).toContain(
        `alter table public.${table} enable row level security`,
      )
      expect(workspace).toMatch(
        new RegExp(
          `create policy [^\\n]+ on public\\.${table}[\\s\\S]*?auth\\.uid\\(\\)`,
        ),
      )
    }
    expect(workspace).toContain('workspace_files_storage_select_own')
    expect(workspace).toContain('workspace_files_storage_insert_own')
    expect(workspace).toContain('workspace_files_storage_delete_own')
    expect(workspace).toContain('file.storage_path = name')
    expect(workspace).not.toContain('drop policy if exists private_media_select_own')
    expect(workspace).toContain('file_size_limit = 52428800')
  })

  it('keeps authenticated quiz and revision RPCs invoker-only in the exposed schema', () => {
    for (const name of [
      'duplicate_quiz',
      'get_quiz_attempt',
      'record_flashcard_review',
      'save_quiz_answers',
      'start_quiz_attempt',
      'submit_quiz_attempt',
    ]) {
      expect(rpcHardening).toContain(`alter function public.${name}`)
      expect(rpcHardening).toContain(`create function public.${name}`)
    }
    expect(rpcHardening).toContain('set schema medora_private')
    expect(rpcHardening).toContain('language sql security invoker set search_path =')
  })
})
