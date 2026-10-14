-- MEDORA private media bucket. No public read policy is created.

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'private-media',
  'private-media',
  false,
  52428800,
  array['image/jpeg', 'image/png', 'image/webp', 'application/pdf', 'audio/mpeg']::text[]
)
on conflict (id) do update set
  name = excluded.name,
  public = false,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

-- The first path segment must be the authenticated user's UUID and each object
-- must be exactly one generated filename below that folder.
create policy private_media_select_own on storage.objects
for select to authenticated
using (
  bucket_id = 'private-media'
  and owner_id = (select auth.uid()::text)
  and (storage.foldername(name))[1] = (select auth.uid()::text)
  and array_length(storage.foldername(name), 1) = 1
  and name ~ ('^' || (select auth.uid()::text) || '/[0-9a-f-]{36}[.](jpg|png|webp|pdf|mp3)$')
);

create policy private_media_insert_own on storage.objects
for insert to authenticated
with check (
  bucket_id = 'private-media'
  and owner_id = (select auth.uid()::text)
  and (storage.foldername(name))[1] = (select auth.uid()::text)
  and array_length(storage.foldername(name), 1) = 1
  and name ~ ('^' || (select auth.uid()::text) || '/[0-9a-f-]{36}[.](jpg|png|webp|pdf|mp3)$')
  and lower(storage.extension(name)) in ('jpg', 'png', 'webp', 'pdf', 'mp3')
);

create policy private_media_update_own on storage.objects
for update to authenticated
using (
  bucket_id = 'private-media' and owner_id = (select auth.uid()::text)
  and (storage.foldername(name))[1] = (select auth.uid()::text)
)
with check (
  bucket_id = 'private-media'
  and owner_id = (select auth.uid()::text)
  and (storage.foldername(name))[1] = (select auth.uid()::text)
  and array_length(storage.foldername(name), 1) = 1
  and name ~ ('^' || (select auth.uid()::text) || '/[0-9a-f-]{36}[.](jpg|png|webp|pdf|mp3)$')
);

create policy private_media_delete_own on storage.objects
for delete to authenticated
using (
  bucket_id = 'private-media' and owner_id = (select auth.uid()::text)
  and (storage.foldername(name))[1] = (select auth.uid()::text)
);
