-- Repair the birthday media relationship without changing existing data.
-- A composite SET NULL must only clear the nullable media pointer; user_id is
-- required for ownership and must remain intact.

alter table public.memories
  drop constraint memories_media_asset_owner_fk,
  add constraint memories_media_asset_owner_fk
  foreign key (user_id, media_asset_id)
  references public.media_assets(user_id, id)
  on delete set null (media_asset_id);
