-- Private two-person birthday companion space.
-- Existing personal birthday memories and release gates remain unchanged.

create table public.couple_spaces (
  id uuid primary key default gen_random_uuid(),
  name text not null default 'Pooja × Ayush' check (char_length(name) between 1 and 100),
  created_by uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now()
);

create table public.couple_space_members (
  space_id uuid not null references public.couple_spaces(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  role text not null default 'member' check (role in ('owner', 'member')),
  joined_at timestamptz not null default now(),
  primary key (space_id, user_id)
);

create unique index couple_space_members_user_unique_idx
  on public.couple_space_members(user_id);

create table public.couple_memories (
  id uuid primary key default gen_random_uuid(),
  space_id uuid not null references public.couple_spaces(id) on delete cascade,
  author_id uuid not null,
  title text not null check (char_length(trim(title)) between 1 and 240),
  body text not null default '' check (char_length(body) <= 10000),
  occurred_on date not null,
  created_at timestamptz not null default now(),
  foreign key (space_id, author_id)
    references public.couple_space_members(space_id, user_id) on delete cascade
);

create table public.couple_hearts (
  id uuid primary key default gen_random_uuid(),
  space_id uuid not null references public.couple_spaces(id) on delete cascade,
  sender_id uuid not null,
  kind text not null default 'heart' check (kind = 'heart'),
  created_at timestamptz not null default now(),
  foreign key (space_id, sender_id)
    references public.couple_space_members(space_id, user_id) on delete cascade
);

create table public.couple_countdowns (
  id uuid primary key default gen_random_uuid(),
  space_id uuid not null references public.couple_spaces(id) on delete cascade,
  created_by uuid not null,
  title text not null check (char_length(trim(title)) between 1 and 120),
  target_at timestamptz not null,
  timezone text not null default 'Asia/Kolkata' check (char_length(timezone) between 1 and 80),
  created_at timestamptz not null default now(),
  foreign key (space_id, created_by)
    references public.couple_space_members(space_id, user_id) on delete cascade
);

create index couple_memories_space_date_idx on public.couple_memories(space_id, occurred_on desc, created_at desc);
create index couple_hearts_space_created_idx on public.couple_hearts(space_id, created_at desc);
create index couple_countdowns_space_target_idx on public.couple_countdowns(space_id, target_at);

create function medora_private.is_couple_member(target_space uuid)
returns boolean language sql stable security invoker set search_path = '' as $fn$
  select target_space is not null and exists (
    select 1 from public.couple_space_members member
    where member.space_id = target_space and member.user_id = (select auth.uid())
  );
$fn$;
revoke all on function medora_private.is_couple_member(uuid) from public, anon;
grant execute on function medora_private.is_couple_member(uuid) to authenticated;

alter table public.couple_spaces enable row level security;
alter table public.couple_space_members enable row level security;
alter table public.couple_memories enable row level security;
alter table public.couple_hearts enable row level security;
alter table public.couple_countdowns enable row level security;

revoke all on public.couple_spaces, public.couple_space_members, public.couple_memories, public.couple_hearts, public.couple_countdowns from public, anon, authenticated;
grant select on public.couple_spaces, public.couple_space_members to authenticated;
grant select, insert on public.couple_memories to authenticated;
grant select, insert on public.couple_hearts to authenticated;
grant select, insert, update, delete on public.couple_countdowns to authenticated;

create policy couple_spaces_member_read on public.couple_spaces for select to authenticated using (medora_private.is_couple_member(id));
create policy couple_members_self_read on public.couple_space_members for select to authenticated using (user_id = (select auth.uid()));
create policy couple_memories_member_read on public.couple_memories for select to authenticated using (medora_private.is_couple_member(space_id));
create policy couple_memories_member_insert on public.couple_memories for insert to authenticated with check (author_id = (select auth.uid()) and medora_private.is_couple_member(space_id));
create policy couple_hearts_member_read on public.couple_hearts for select to authenticated using (medora_private.is_couple_member(space_id));
create policy couple_hearts_member_insert on public.couple_hearts for insert to authenticated with check (sender_id = (select auth.uid()) and medora_private.is_couple_member(space_id));
create policy couple_countdowns_member_read on public.couple_countdowns for select to authenticated using (medora_private.is_couple_member(space_id));
create policy couple_countdowns_member_insert on public.couple_countdowns for insert to authenticated with check (created_by = (select auth.uid()) and medora_private.is_couple_member(space_id));
create policy couple_countdowns_creator_update on public.couple_countdowns for update to authenticated using (created_by = (select auth.uid()) and medora_private.is_couple_member(space_id)) with check (created_by = (select auth.uid()) and medora_private.is_couple_member(space_id));
create policy couple_countdowns_creator_delete on public.couple_countdowns for delete to authenticated using (created_by = (select auth.uid()) and medora_private.is_couple_member(space_id));

-- Provisioning is performed by a trusted owner-only process; browser clients cannot add members.
