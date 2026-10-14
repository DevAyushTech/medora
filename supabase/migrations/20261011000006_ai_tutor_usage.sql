-- Stage 7. No conversations, prompt text, sources, or credentials are persisted.
-- Access is provisioned by the project owner, separately from public registration.
create table public.tutor_access (
  user_id uuid primary key references public.profiles(id) on delete cascade,
  enabled boolean not null default false
);
alter table public.tutor_access enable row level security;
create policy tutor_access_select_own on public.tutor_access for select to authenticated
  using (user_id = (select auth.uid()));
revoke all on public.tutor_access from public, anon, authenticated;
grant select on public.tutor_access to authenticated;

create table public.tutor_usage_daily (
  user_id uuid not null references public.profiles(id) on delete cascade,
  usage_date date not null,
  request_count integer not null default 0 check (request_count >= 0),
  input_characters bigint not null default 0 check (input_characters >= 0),
  output_characters bigint not null default 0 check (output_characters >= 0),
  input_tokens bigint not null default 0 check (input_tokens >= 0),
  output_tokens bigint not null default 0 check (output_tokens >= 0),
  primary key (user_id, usage_date)
);
create table public.tutor_requests (
  user_id uuid not null references public.profiles(id) on delete cascade,
  request_id uuid not null,
  started_at timestamptz not null default now(),
  lease_until timestamptz not null default now() + interval '60 seconds',
  status text not null default 'reserved' check (status in ('reserved','succeeded','failed','cancelled')),
  primary key (user_id, request_id)
);
create index tutor_requests_active_idx on public.tutor_requests(user_id, lease_until) where status = 'reserved';
alter table public.tutor_usage_daily enable row level security;
alter table public.tutor_requests enable row level security;
revoke all on public.tutor_usage_daily, public.tutor_requests from public, anon, authenticated;
-- No browser policies or writes. Accounting is server-only, not an AI content store.
grant select, insert, update, delete on public.tutor_access, public.tutor_usage_daily, public.tutor_requests to service_role;

create function public.reserve_tutor_request(
  target_user uuid, target_request uuid, request_characters integer,
  daily_limit integer, min_interval_seconds integer
) returns text language plpgsql security definer set search_path = '' as $$
declare
  today date := (now() at time zone 'UTC')::date;
  used integer;
begin
  -- Only service_role has EXECUTE. target_user is the independently verified Auth user.
  if target_user is null or target_request is null or request_characters is null
     or request_characters not between 1 and 40000 or daily_limit is null
     or daily_limit not between 1 and 100 or min_interval_seconds is null
     or min_interval_seconds not between 2 and 60 then
    raise exception 'Invalid quota request' using errcode='22023';
  end if;
  if not exists(select 1 from public.tutor_access where user_id=target_user and enabled) then
    return 'not_enabled';
  end if;
  -- Serializes all instances for this owner, including requests straddling UTC midnight.
  perform pg_advisory_xact_lock(hashtextextended('tutor:' || target_user::text, 0));
  if exists(select 1 from public.tutor_requests where user_id=target_user and request_id=target_request) then
    return 'duplicate';
  end if;
  if exists(select 1 from public.tutor_requests where user_id=target_user and status='reserved' and lease_until>now()) then
    return 'busy';
  end if;
  if exists(select 1 from public.tutor_requests where user_id=target_user and started_at>now()-make_interval(secs=>min_interval_seconds)) then
    return 'too_soon';
  end if;
  insert into public.tutor_usage_daily(user_id, usage_date) values(target_user,today) on conflict do nothing;
  select request_count into used from public.tutor_usage_daily where user_id=target_user and usage_date=today for update;
  if used>=daily_limit then return 'daily_limit'; end if;
  insert into public.tutor_requests(user_id,request_id) values(target_user,target_request);
  update public.tutor_usage_daily set request_count=request_count+1,
    input_characters=input_characters+request_characters where user_id=target_user and usage_date=today;
  return 'accepted';
end;
$$;

create function public.finish_tutor_request(
  target_user uuid, target_request uuid, outcome text,
  output_chars integer, input_token_count integer, output_token_count integer
) returns void language plpgsql security definer set search_path = '' as $$
declare started timestamptz;
begin
  if outcome is null or outcome not in ('succeeded','failed','cancelled') or output_chars is null
     or output_chars not between 0 and 20000 or input_token_count is null
     or input_token_count not between 0 and 100000 or output_token_count is null
     or output_token_count not between 0 and 100000 then
    raise exception 'Invalid accounting request' using errcode='22023';
  end if;
  perform pg_advisory_xact_lock(hashtextextended('tutor:' || target_user::text, 0));
  update public.tutor_requests set status=outcome where user_id=target_user
    and request_id=target_request and status='reserved' returning started_at into started;
  if not found then return; end if;
  update public.tutor_usage_daily set output_characters=output_characters+output_chars,
    input_tokens=input_tokens+input_token_count, output_tokens=output_tokens+output_token_count
    where user_id=target_user and usage_date=(started at time zone 'UTC')::date;
end;
$$;
revoke all on function public.reserve_tutor_request(uuid,uuid,integer,integer,integer),
  public.finish_tutor_request(uuid,uuid,text,integer,integer,integer) from public, anon, authenticated;
grant execute on function public.reserve_tutor_request(uuid,uuid,integer,integer,integer),
  public.finish_tutor_request(uuid,uuid,text,integer,integer,integer) to service_role;
