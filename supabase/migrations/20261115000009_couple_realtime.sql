-- Realtime publication for the authenticated couple-space event stream.
-- Table RLS remains the authorization boundary for every subscriber.
alter table public.couple_hearts replica identity full;
alter table public.couple_memories replica identity full;
alter table public.couple_countdowns replica identity full;

do $do$
begin
  if exists (select 1 from pg_catalog.pg_publication where pubname = 'supabase_realtime') then
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime'
      and schemaname = 'public' and tablename = 'couple_hearts'
  ) then
    alter publication supabase_realtime add table public.couple_hearts;
  end if;
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime'
      and schemaname = 'public' and tablename = 'couple_memories'
  ) then
    alter publication supabase_realtime add table public.couple_memories;
  end if;
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime'
      and schemaname = 'public' and tablename = 'couple_countdowns'
  ) then
    alter publication supabase_realtime add table public.couple_countdowns;
  end if;
  end if;
end;
$do$;
