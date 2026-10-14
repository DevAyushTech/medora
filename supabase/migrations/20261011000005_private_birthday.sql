-- Stage 6 private birthday experience.
-- No dates, account identifiers, letter text, captions, or media are seeded here.

alter table public.birthday_settings
  add column reveal_at timestamptz,
  add constraint birthday_reveal_timezone_valid check (
    char_length(trim(timezone)) between 1 and 80
  );

alter table public.letters
  add column author text not null default '' check (char_length(author) <= 160),
  add column subtitle text not null default '' check (char_length(subtitle) <= 240);

alter table public.memories
  add column media_asset_id uuid;

alter table public.memories
  add constraint memories_media_asset_owner_fk
  foreign key (user_id, media_asset_id)
  references public.media_assets(user_id, id)
  on delete set null;

create function public.validate_birthday_timezone() returns trigger
language plpgsql set search_path = '' as $$
begin
  if not exists (
    select 1 from pg_catalog.pg_timezone_names where name = new.timezone
  ) then
    raise exception 'Invalid birthday timezone' using errcode = '22023';
  end if;
  return new;
end;
$$;

create trigger birthday_settings_valid_timezone
before insert or update on public.birthday_settings
for each row execute function public.validate_birthday_timezone();

revoke all on function public.validate_birthday_timezone() from public, anon, authenticated;

-- This is the only release decision used by protected birthday content policies.
-- It binds the requested owner to auth.uid(), so a client cannot ask about another
-- account or supply an unlock boolean/date of its own.
create function medora_private.birthday_released(target_user uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select target_user is not null
    and target_user = auth.uid()
    and exists (
      select 1
      from public.birthday_settings
      where user_id = target_user
        and reveal_at is not null
        and reveal_at <= now()
    );
$$;

grant usage on schema medora_private to authenticated;
revoke all on function medora_private.birthday_released(uuid) from public, anon;
grant execute on function medora_private.birthday_released(uuid) to authenticated;

create function public.get_birthday_release_state() returns jsonb
language sql stable security definer set search_path = '' as $$
  select coalesce(
    (
      select jsonb_build_object(
        'configured', reveal_at is not null,
        'reveal_at', reveal_at,
        'timezone', timezone,
        'released', reveal_at is not null and reveal_at <= now()
      )
      from public.birthday_settings
      where user_id = auth.uid()
    ),
    jsonb_build_object(
      'configured', false,
      'reveal_at', null,
      'timezone', null,
      'released', false
    )
  );
$$;

revoke all on function public.get_birthday_release_state() from public, anon;
grant execute on function public.get_birthday_release_state() to authenticated;

-- Settings are recipient-readable metadata only. The authoritative reveal timestamp
-- is provisioned through the documented trusted setup process, not the browser.
revoke all on public.birthday_settings from public, anon, authenticated;
grant select on public.birthday_settings to authenticated;

drop policy if exists birthday_insert_own on public.birthday_settings;
drop policy if exists birthday_update_own on public.birthday_settings;
drop policy if exists birthday_delete_own on public.birthday_settings;

-- Letter content is read-only to the recipient and invisible until release.
revoke all on public.letters from public, anon, authenticated;
grant select on public.letters to authenticated;
drop policy if exists letters_select_own on public.letters;
drop policy if exists letters_insert_own on public.letters;
drop policy if exists letters_update_own on public.letters;
drop policy if exists letters_delete_own on public.letters;
create policy letters_select_released_own on public.letters
for select to authenticated
using (
  user_id = (select auth.uid())
  and medora_private.birthday_released(user_id)
);

-- Recipient-created memories are available only after the gift opens.
revoke all on public.memories from public, anon, authenticated;
grant select, insert, update, delete on public.memories to authenticated;
drop policy if exists memories_select_own on public.memories;
drop policy if exists memories_insert_own on public.memories;
drop policy if exists memories_update_own on public.memories;
drop policy if exists memories_delete_own on public.memories;
create policy memories_select_released_own on public.memories
for select to authenticated
using (user_id = (select auth.uid()) and medora_private.birthday_released(user_id));
create policy memories_insert_released_own on public.memories
for insert to authenticated
with check (user_id = (select auth.uid()) and medora_private.birthday_released(user_id));
create policy memories_update_released_own on public.memories
for update to authenticated
using (user_id = (select auth.uid()) and medora_private.birthday_released(user_id))
with check (user_id = (select auth.uid()) and medora_private.birthday_released(user_id));
create policy memories_delete_released_own on public.memories
for delete to authenticated
using (user_id = (select auth.uid()) and medora_private.birthday_released(user_id));

-- A personal media row and its Storage object are both release-gated. Study assets
-- retain the existing owner-only behavior.
revoke all on public.media_assets from public, anon, authenticated;
grant select, insert, update, delete on public.media_assets to authenticated;
drop policy if exists assets_select_own on public.media_assets;
drop policy if exists assets_insert_own on public.media_assets;
drop policy if exists assets_update_own on public.media_assets;
drop policy if exists assets_delete_own on public.media_assets;
create policy assets_select_release_own on public.media_assets
for select to authenticated
using (
  user_id = (select auth.uid())
  and (purpose <> 'personal' or medora_private.birthday_released(user_id))
);
create policy assets_insert_release_own on public.media_assets
for insert to authenticated
with check (
  user_id = (select auth.uid())
  and (purpose <> 'personal' or medora_private.birthday_released(user_id))
);
create policy assets_update_release_own on public.media_assets
for update to authenticated
using (
  user_id = (select auth.uid())
  and (purpose <> 'personal' or medora_private.birthday_released(user_id))
)
with check (
  user_id = (select auth.uid())
  and (purpose <> 'personal' or medora_private.birthday_released(user_id))
);
create policy assets_delete_release_own on public.media_assets
for delete to authenticated
using (
  user_id = (select auth.uid())
  and (purpose <> 'personal' or medora_private.birthday_released(user_id))
);

-- Storage remains private. A client can only access a managed object owned by the
-- current user, with personal objects additionally gated by the release function.
drop policy if exists private_media_select_own on storage.objects;
drop policy if exists private_media_insert_own on storage.objects;
drop policy if exists private_media_update_own on storage.objects;
drop policy if exists private_media_delete_own on storage.objects;

create policy private_media_select_own on storage.objects
for select to authenticated
using (
  bucket_id = 'private-media'
  and owner_id = (select auth.uid()::text)
  and (storage.foldername(name))[1] = (select auth.uid()::text)
  and array_length(storage.foldername(name), 1) = 1
  and name ~ ('^' || (select auth.uid()::text) || '/[0-9a-f-]{36}[.](jpg|png|webp|pdf|mp3)$')
  and exists (
    select 1 from public.media_assets asset
    where asset.user_id = (select auth.uid())
      and asset.storage_path = storage.objects.name
      and (asset.purpose <> 'personal' or medora_private.birthday_released(asset.user_id))
  )
);

create policy private_media_insert_own on storage.objects
for insert to authenticated
with check (
  bucket_id = 'private-media'
  and owner_id = (select auth.uid()::text)
  and (storage.foldername(name))[1] = (select auth.uid()::text)
  and array_length(storage.foldername(name), 1) = 1
  and name ~ ('^' || (select auth.uid()::text) || '/[0-9a-f-]{36}[.](jpg|png|webp|pdf|mp3)$')
  and exists (
    select 1 from public.media_assets asset
    where asset.user_id = (select auth.uid())
      and asset.storage_path = storage.objects.name
      and (asset.purpose <> 'personal' or medora_private.birthday_released(asset.user_id))
  )
);

create policy private_media_update_own on storage.objects
for update to authenticated
using (
  bucket_id = 'private-media'
  and owner_id = (select auth.uid()::text)
  and exists (
    select 1 from public.media_assets asset
    where asset.user_id = (select auth.uid())
      and asset.storage_path = storage.objects.name
      and (asset.purpose <> 'personal' or medora_private.birthday_released(asset.user_id))
  )
)
with check (
  bucket_id = 'private-media'
  and owner_id = (select auth.uid()::text)
  and (storage.foldername(name))[1] = (select auth.uid()::text)
  and array_length(storage.foldername(name), 1) = 1
  and name ~ ('^' || (select auth.uid()::text) || '/[0-9a-f-]{36}[.](jpg|png|webp|pdf|mp3)$')
  and exists (
    select 1 from public.media_assets asset
    where asset.user_id = (select auth.uid())
      and asset.storage_path = storage.objects.name
      and (asset.purpose <> 'personal' or medora_private.birthday_released(asset.user_id))
  )
);

create policy private_media_delete_own on storage.objects
for delete to authenticated
using (
  bucket_id = 'private-media'
  and owner_id = (select auth.uid()::text)
  and exists (
    select 1 from public.media_assets asset
    where asset.user_id = (select auth.uid())
      and asset.storage_path = storage.objects.name
      and (asset.purpose <> 'personal' or medora_private.birthday_released(asset.user_id))
  )
);
