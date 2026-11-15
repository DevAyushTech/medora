import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'

const root = (path: string) => readFileSync(resolve(process.cwd(), path), 'utf8')
const couple = root('supabase/migrations/20261115000008_couple_space.sql')
const realtime = root('supabase/migrations/20261115000009_couple_realtime.sql')
const hardening = root(
  'supabase/migrations/20261115000010_couple_space_hardening_and_photos.sql',
)
const provision = root('supabase/couple-space-provision.example.sql')
const client = root('src/features/birthday/LoveTracker.tsx')

describe('private couple-space security contract', () => {
  it('scopes every shared data table to a couple-space membership', () => {
    for (const table of [
      'couple_spaces',
      'couple_space_members',
      'couple_memories',
      'couple_hearts',
      'couple_countdowns',
    ]) {
      expect(couple).toContain(`alter table public.${table} enable row level security`)
    }
    expect(couple).toContain('author_id = (select auth.uid())')
    expect(couple).toContain('sender_id = (select auth.uid())')
    expect(couple).toContain('couple_space_members_user_unique_idx')
    expect(couple).toContain('created_by = (select auth.uid())')
  })

  it('uses non-recursive, caller-scoped membership checks', () => {
    expect(couple).toContain('security invoker')
    expect(couple).not.toContain('security definer')
    expect(couple).toContain('create policy couple_members_self_read')
    expect(hardening).toContain('create policy couple_members_self_read')
    expect(hardening).toContain('using (user_id = (select auth.uid()))')
    expect(hardening).toContain('security invoker')
    expect(hardening).not.toMatch(
      /create or replace function medora_private\.is_couple_member[\s\S]*?security definer/i,
    )
  })

  it('keeps shared photos private and restricts membership, paths, MIME types and size', () => {
    expect(hardening).toContain("'couple-memory-photos'")
    expect(hardening).toContain('public = false')
    expect(hardening).toContain('10485760')
    expect(hardening).toContain("array['image/jpeg', 'image/png', 'image/webp']")
    expect(hardening).toContain('medora_private.is_couple_member')
    expect(hardening).toContain('storage.foldername(name)')
    expect(hardening).toContain('couple_memories_image_path_check')
  })

  it('publishes only the shared event tables to Realtime', () => {
    expect(realtime).toContain("tablename = 'couple_hearts'")
    expect(realtime).toContain("tablename = 'couple_memories'")
    expect(realtime).toContain("tablename = 'couple_countdowns'")
    expect(realtime).not.toContain("tablename = 'letters'")
    expect(realtime).not.toContain("tablename = 'memories'")
  })

  it('requires owner-run provisioning for two existing, distinct accounts', () => {
    expect(provision).toContain('auth.users')
    expect(provision).toContain('ayush_user = pooja_user')
    expect(provision.toLowerCase()).toContain(
      'one or both accounts are already assigned',
    )
    expect(provision).toContain('values (new_space, ayush_user')
    expect(client).toContain("from('couple_space_members')")
    expect(client).toContain("from('couple-memory-photos')")
  })
})
