-- MEDORA Stage 4 study workspace fields.
-- Additive migration: existing records retain their values and ownership policies.

alter table public.subjects
  add column if not exists description text not null default '' check (char_length(description) <= 1000),
  add column if not exists color text not null default 'sage' check (color in ('navy', 'sage', 'teal', 'sand', 'plum'));

alter table public.topics
  add column if not exists status text not null default 'not_started' check (status in ('not_started', 'in_progress', 'completed'));

alter table public.topics
  add constraint topics_owner_subject_key unique (user_id, id, subject_id);

alter table public.study_tasks
  add column if not exists description text not null default '' check (char_length(description) <= 2000),
  add column if not exists subject_id uuid,
  add column if not exists due_time time,
  add column if not exists status text not null default 'pending' check (status in ('pending', 'in_progress', 'completed')),
  add column if not exists actual_minutes integer check (actual_minutes is null or actual_minutes between 1 and 1440);

update public.study_tasks
set status = case when completed then 'completed' else 'pending' end
where status = 'pending' and completed;

alter table public.study_tasks drop constraint if exists study_tasks_priority_check;
alter table public.study_tasks alter column priority set default 'medium';

update public.study_tasks
set priority = 'medium'
where priority = 'normal';

alter table public.study_tasks add constraint study_tasks_priority_check check (priority in ('low', 'medium', 'high'));

-- Preserve subject context for tasks created before this column existed.
update public.study_tasks task set subject_id = topic.subject_id
from public.topics topic
where task.topic_id = topic.id and task.user_id = topic.user_id;

alter table public.study_tasks
  add constraint study_tasks_topic_requires_subject check (topic_id is null or subject_id is not null),
  add constraint study_tasks_time_requires_date check (due_time is null or due_date is not null);

alter table public.study_tasks
  add constraint study_tasks_subject_owner_fk
  foreign key (user_id, subject_id) references public.subjects(user_id, id) on delete cascade;

alter table public.study_tasks
  add constraint study_tasks_topic_subject_owner_fk
  foreign key (user_id, topic_id, subject_id) references public.topics(user_id, id, subject_id) on delete cascade;

create or replace function public.sync_study_task_status()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  if tg_op = 'INSERT' then
    if new.status = 'completed' then
      new.completed := true;
    elsif new.completed then
      new.status := 'completed';
    end if;
  elsif new.status is distinct from old.status then
    new.completed := (new.status = 'completed');
  elsif new.completed is distinct from old.completed then
    new.status := case when new.completed then 'completed' else 'pending' end;
  end if;
  return new;
end;
$$;

drop trigger if exists study_tasks_sync_status on public.study_tasks;
create trigger study_tasks_sync_status
  before insert or update on public.study_tasks
  for each row execute function public.sync_study_task_status();

revoke all on function public.sync_study_task_status() from public;

alter table public.study_tasks add constraint study_tasks_status_consistent
  check (completed = (status = 'completed'));

alter table public.user_preferences
  add column if not exists date_format text not null default 'long' check (date_format in ('long', 'short', 'iso')),
  add column if not exists week_start smallint not null default 1 check (week_start between 0 and 6);

create index if not exists study_tasks_status_idx on public.study_tasks(user_id, status, due_date);
create index if not exists subjects_active_order_idx on public.subjects(user_id, archived, position);
create index if not exists topics_status_order_idx on public.topics(user_id, subject_id, status, position);
create index if not exists study_tasks_subject_idx on public.study_tasks(user_id, subject_id);
create index if not exists study_tasks_topic_idx on public.study_tasks(user_id, topic_id);
