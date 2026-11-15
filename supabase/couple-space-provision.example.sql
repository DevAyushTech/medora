-- One-time trusted provisioning example for the Pooja × Ayush shared space.
-- Run as Supabase project owner in SQL editor after migration 20261115000008.
-- Replace both UUIDs with the intended, already-provisioned auth.users IDs.
-- Do not commit a completed copy containing real account IDs.
-- Execute the statements in the Supabase SQL Editor as the project owner, not via the browser client.

begin;

do $$
declare
  ayush_user uuid := null; -- replace with Ayush's auth.users.id
  pooja_user uuid := null; -- replace with Pooja's auth.users.id
  new_space uuid;
begin
  if ayush_user is null or pooja_user is null or ayush_user = pooja_user then
    raise exception 'Set two distinct, existing account UUIDs before provisioning';
  end if;
  if not exists (select 1 from auth.users where id = ayush_user)
     or not exists (select 1 from auth.users where id = pooja_user) then
    raise exception 'Both accounts must exist before provisioning';
  end if;

  if exists (
    select 1 from public.couple_space_members
    where user_id in (ayush_user, pooja_user)
  ) then
    raise exception 'One or both accounts are already assigned to a couple space';
  end if;

  insert into public.couple_spaces(name, created_by)
  values ('Pooja × Ayush', ayush_user)
  returning id into new_space;

  insert into public.couple_space_members(space_id, user_id, role)
  values (new_space, ayush_user, 'owner'), (new_space, pooja_user, 'member');
end;
$$;

commit;
