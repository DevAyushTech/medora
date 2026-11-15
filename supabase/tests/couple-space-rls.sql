-- Run with Supabase local test harness / pgTAP after applying migrations.
-- This contract is intentionally manual until two fixture auth users are available.
begin;
select plan(12);
select has_table('public', 'couple_spaces');
select has_table('public', 'couple_space_members');
select has_table('public', 'couple_memories');
select has_table('public', 'couple_hearts');
select has_table('public', 'couple_countdowns');
select ok((select relrowsecurity from pg_class where oid = 'public.couple_spaces'::regclass), 'couple spaces enable RLS');
select ok((select relrowsecurity from pg_class where oid = 'public.couple_space_members'::regclass), 'couple space members enable RLS');
select ok((select relrowsecurity from pg_class where oid = 'public.couple_memories'::regclass), 'couple memories enable RLS');
select ok((select relrowsecurity from pg_class where oid = 'public.couple_hearts'::regclass), 'couple hearts enable RLS');
select ok((select relrowsecurity from pg_class where oid = 'public.couple_countdowns'::regclass), 'couple countdowns enable RLS');
select ok((select not prosecdef from pg_proc where oid = 'medora_private.is_couple_member(uuid)'::regprocedure), 'membership helper runs as invoker');
select ok((select not public from storage.buckets where id = 'couple-memory-photos'), 'couple photo bucket is private');
select * from finish();
rollback;
