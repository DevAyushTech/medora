-- Harden couple membership RLS and add private shared-memory photo storage.
-- SECURITY INVOKER is deliberate: the membership lookup is constrained by the
-- self-read policy below, avoiding SECURITY DEFINER and recursive RLS policies.

drop policy if exists couple_members_member_read on public.couple_space_members;
drop policy if exists couple_members_self_read on public.couple_space_members;
create policy couple_members_self_read
on public.couple_space_members
for select to authenticated
using (user_id = (select auth.uid()));

create or replace function medora_private.is_couple_member(target_space uuid)
returns boolean
language sql
stable
security invoker
set search_path = ''
as $$
  select target_space is not null and exists (
    select 1
    from public.couple_space_members as member
    where member.space_id = target_space
      and member.user_id = (select auth.uid())
  );
$$;

revoke all on function medora_private.is_couple_member(uuid) from public, anon;
grant usage on schema medora_private to authenticated;
grant execute on function medora_private.is_couple_member(uuid) to authenticated;

alter table public.couple_memories
  add column if not exists image_path text;

alter table public.couple_memories
  drop constraint if exists couple_memories_image_path_check;

alter table public.couple_memories
  add constraint couple_memories_image_path_check
  check (
    image_path is null
    or image_path ~ ('^' || space_id::text || '/[0-9a-f-]{36}[.](jpg|png|webp)$')
  );

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'couple-memory-photos',
  'couple-memory-photos',
  false,
  10485760,
  array['image/jpeg', 'image/png', 'image/webp']::text[]
)
on conflict (id) do update set
  name = excluded.name,
  public = false,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists couple_photos_member_select on storage.objects;
create policy couple_photos_member_select
on storage.objects
for select to authenticated
using (
  bucket_id = 'couple-memory-photos'
  and array_length(storage.foldername(name), 1) = 1
  and case
    when (storage.foldername(name))[1] ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
    then medora_private.is_couple_member((storage.foldername(name))[1]::uuid)
    else false
  end
  and name ~ '^[0-9a-f-]{36}/[0-9a-f-]{36}[.](jpg|png|webp)$'
);

drop policy if exists couple_photos_member_insert on storage.objects;
create policy couple_photos_member_insert
on storage.objects
for insert to authenticated
with check (
  bucket_id = 'couple-memory-photos'
  and array_length(storage.foldername(name), 1) = 1
  and case
    when (storage.foldername(name))[1] ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
    then medora_private.is_couple_member((storage.foldername(name))[1]::uuid)
    else false
  end
  and name ~ '^[0-9a-f-]{36}/[0-9a-f-]{36}[.](jpg|png|webp)$'
  and lower(storage.extension(name)) in ('jpg', 'png', 'webp')
);

drop policy if exists couple_photos_member_delete on storage.objects;
create policy couple_photos_member_delete
on storage.objects
for delete to authenticated
using (
  bucket_id = 'couple-memory-photos'
  and array_length(storage.foldername(name), 1) = 1
  and case
    when (storage.foldername(name))[1] ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
    then medora_private.is_couple_member((storage.foldername(name))[1]::uuid)
    else false
  end
  and name ~ '^[0-9a-f-]{36}/[0-9a-f-]{36}[.](jpg|png|webp)$'
);
